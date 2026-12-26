import { initializeApp, cert, getApps } from "firebase-admin/app";

const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY;
const privateKey = rawPrivateKey ? rawPrivateKey.replace(/\\n/g, "\n") : undefined;

let isFirebaseInitialized = false;

if (getApps().length === 0) {
    if (projectId && clientEmail && privateKey) {
        try {
            initializeApp({
                credential: cert({
                    projectId,
                    clientEmail,
                    privateKey
                })
            });
            isFirebaseInitialized = true;
        } catch (error) {
            console.warn(
                "[FirebaseAdmin] Failed to initialize Firebase Admin SDK:",
                error?.message || error
            );
        }
    } else {
        console.warn(
            "[FirebaseAdmin] Missing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY in environment. Push notifications will be disabled."
        );
    }
} else {
    isFirebaseInitialized = true;
}

export { isFirebaseInitialized };
