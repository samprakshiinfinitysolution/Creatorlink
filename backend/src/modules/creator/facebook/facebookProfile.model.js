import mongoose from "mongoose";

const encryptedTokenSchema = new mongoose.Schema({
    iv: { type: String, required: true, trim: true },
    content: { type: String, required: true, trim: true },
    tag: { type: String, required: true, trim: true }
}, { _id: false });

const facebookProfileSchema = new mongoose.Schema({
    creator: { type: mongoose.Schema.Types.ObjectId, ref: "Auth", required: true, unique: true, index: true },
    facebookUserId: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    profilePictureUrl: { type: String, trim: true, default: "" },
    grantedPermissions: { type: [String], default: [] },
    tokenType: { type: String, enum: ["USER"], default: "USER" },
    encryptedUserAccessToken: { type: encryptedTokenSchema, default: null, select: false },
    tokenExpiresAt: { type: Date, default: null },
    status: { type: String, enum: ["CONNECTED", "DISCONNECTED", "EXPIRED"], default: "CONNECTED", index: true },
    disconnectionReason: { type: String, trim: true, default: "" }
}, { timestamps: true });

export default mongoose.model("FacebookProfile", facebookProfileSchema);
