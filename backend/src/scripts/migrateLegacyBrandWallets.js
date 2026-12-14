import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import {
    getBrandWalletMigrationReportService,
    migrateLegacyBrandWalletService
} from "../modules/subscriptions/brandWalletMigration.service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config();

export async function runLegacyBrandWalletMigrationCli(argv = process.argv.slice(2)) {
    const execute = argv.includes("--execute");
    const backupConfirmed = argv.includes("--backup-confirmed");
    const brandIndex = argv.indexOf("--brand");
    const brandId = brandIndex >= 0 ? argv[brandIndex + 1] : undefined;
    if (execute && (!brandId || !backupConfirmed)) {
        throw new Error("Execution requires --brand <Auth id> and --backup-confirmed. Default mode is read-only dry-run.");
    }
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!mongoUri) throw new Error("MONGO_URI or MONGODB_URI is required");
    await mongoose.connect(mongoUri);
    try {
        const result = execute
            ? await migrateLegacyBrandWalletService({ brandId, backupConfirmed })
            : await getBrandWalletMigrationReportService({ brandId });
        console.log(JSON.stringify({ mode: execute ? "execute" : "dry-run", result }, null, 2));
        return result;
    } finally {
        await mongoose.disconnect();
    }
}

if (process.argv[1] && process.argv[1].endsWith("migrateLegacyBrandWallets.js")) {
    runLegacyBrandWalletMigrationCli().catch((error) => {
        console.error("Legacy Brand wallet migration failed:", error?.message || error);
        process.exitCode = 1;
    });
}
