import mongoose from "mongoose";

// Safe, data-preserving index migration for multi-Page Facebook connections.
const uri = process.env.MONGO_URI;
if (!uri) throw new Error("MONGO_URI is required to migrate Facebook indexes.");

await mongoose.connect(uri);
try {
    const collection = mongoose.connection.collection("facebookaccounts");
    const indexes = await collection.indexes();
    await collection.createIndex({ creator: 1, pageId: 1 }, { unique: true, name: "creator_1_pageId_1" });
    for (const index of indexes) {
        const keys = Object.keys(index.key || {});
        if (index.name === "creator_1" || index.name === "pageId_1") {
            await collection.dropIndex(index.name);
        } else if (index.unique && keys.length === 1 && keys[0] === "creator" && index.name !== "_id_" ) {
            await collection.dropIndex(index.name);
        }
    }
    console.log("Facebook Page indexes migrated without deleting account records.");
} finally {
    await mongoose.disconnect();
}
