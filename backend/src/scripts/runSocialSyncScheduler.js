import dns from "node:dns";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { runSocialSyncJob } from "../modules/creator/socialSync/socialSyncScheduler.service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config();

const configureDns = () => {
    try {
        dns.setServers(["8.8.8.8", "8.8.4.4", "1.1.1.1"]);
    } catch {
        // Fallback silently if custom DNS cannot be configured
    }
};

async function main() {
    console.log("================================================================================");
    console.log("   CREATORLINK SOCIAL MEDIA AUTO-SYNC SCHEDULER (INSTAGRAM + FACEBOOK)          ");
    console.log("================================================================================");

    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!mongoUri || typeof mongoUri !== "string" || mongoUri.trim().length === 0) {
        console.error("FATAL: MONGO_URI environment variable is required to run the social sync scheduler.");
        process.exitCode = 1;
        return;
    }

    let exitCode = 0;

    try {
        configureDns();
        await mongoose.connect(mongoUri.trim());
        console.log("Connected to MongoDB successfully.\n");

        const result = await runSocialSyncJob();
        console.log("\nSocial sync execution finished:", JSON.stringify(result, null, 2));

        if (result?.lockLost || result?.instagram?.error || result?.facebook?.error) {
            exitCode = 1;
        }
    } catch (err) {
        exitCode = 1;
        console.error("\nSocial sync scheduler encountered an unhandled error:", err?.message || err);
    } finally {
        if (mongoose.connection.readyState !== 0) {
            try {
                await mongoose.disconnect();
            } catch (discErr) {
                console.error("Failed to disconnect cleanly from MongoDB:", discErr?.message || discErr);
            }
        }
        process.exitCode = exitCode;
    }
}

// Execute only when invoked directly as a CLI/cron entrypoint (safe to import in tests)
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
    main();
}

export default main;
