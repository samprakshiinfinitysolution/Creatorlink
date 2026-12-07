import "dotenv/config";
import mongoose from "mongoose";

// Safe, data-preserving index migration for multi-Page Facebook connections.
// Drops ONLY the obsolete unique creator_1 index while preserving pageId_1 and creator_1_pageId_1.
const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!uri) throw new Error("MONGO_URI is required to migrate Facebook indexes.");

await mongoose.connect(uri);
try {
    const collection = mongoose.connection.collection("facebookaccounts");

    // 1. Pre-migration verification
    const beforeDocCount = await collection.countDocuments();
    const beforeIndexes = await collection.indexes();
    console.log("Pre-migration document count:", beforeDocCount);
    console.log(
        "Pre-migration indexes:",
        JSON.stringify(
            beforeIndexes.map((idx) => ({ name: idx.name, key: idx.key, unique: Boolean(idx.unique) })),
            null,
            2
        )
    );

    // 2. Ensure compound unique index { creator: 1, pageId: 1 } exists
    const hasCompoundUnique = beforeIndexes.some(
        (idx) => idx.key?.creator === 1 && idx.key?.pageId === 1 && Boolean(idx.unique)
    );
    if (!hasCompoundUnique) {
        await collection.createIndex({ creator: 1, pageId: 1 }, { unique: true, name: "creator_1_pageId_1" });
        console.log("Created compound unique index: creator_1_pageId_1");
    }

    // 3. Drop ONLY obsolete unique single-field creator index (never touch pageId_1 or unrelated indexes)
    for (const index of beforeIndexes) {
        const keys = Object.keys(index.key || {});
        const isObsoleteUniqueCreatorIndex =
            keys.length === 1 &&
            keys[0] === "creator" &&
            Boolean(index.unique) &&
            index.name !== "_id_";

        if (isObsoleteUniqueCreatorIndex) {
            await collection.dropIndex(index.name);
            console.log(`Dropped obsolete unique creator index: ${index.name}`);
        }
    }

    // 4. Ensure non-unique creator index exists per schema (creator: { index: true })
    const afterDropIndexes = await collection.indexes();
    const hasNonUniqueCreatorIndex = afterDropIndexes.some(
        (idx) => {
            const keys = Object.keys(idx.key || {});
            return keys.length === 1 && keys[0] === "creator" && !idx.unique;
        }
    );
    if (!hasNonUniqueCreatorIndex) {
        await collection.createIndex({ creator: 1 }, { name: "creator_1" });
        console.log("Created non-unique index: creator_1");
    }

    // 5. Post-migration verification
    const afterDocCount = await collection.countDocuments();
    const afterIndexes = await collection.indexes();
    console.log("Post-migration document count:", afterDocCount);
    console.log(
        "Post-migration indexes:",
        JSON.stringify(
            afterIndexes.map((idx) => ({ name: idx.name, key: idx.key, unique: Boolean(idx.unique) })),
            null,
            2
        )
    );

    const stillHasUniqueCreator = afterIndexes.some((idx) => {
        const keys = Object.keys(idx.key || {});
        return keys.length === 1 && keys[0] === "creator" && Boolean(idx.unique);
    });
    const hasNonUniqueCreatorAfter = afterIndexes.some((idx) => {
        const keys = Object.keys(idx.key || {});
        return keys.length === 1 && keys[0] === "creator" && !idx.unique;
    });
    const hasPreservedPageIdUnique = afterIndexes.some((idx) => {
        const keys = Object.keys(idx.key || {});
        return keys.length === 1 && keys[0] === "pageId" && Boolean(idx.unique);
    });
    const hasCompoundAfter = afterIndexes.some(
        (idx) => idx.key?.creator === 1 && idx.key?.pageId === 1 && Boolean(idx.unique)
    );

    if (stillHasUniqueCreator || !hasNonUniqueCreatorAfter || !hasPreservedPageIdUnique || !hasCompoundAfter || afterDocCount !== beforeDocCount) {
        throw new Error("Post-migration index verification failed!");
    }

    console.log("Facebook Page index migration verified successfully without modifying any documents.");
} finally {
    await mongoose.disconnect();
}
