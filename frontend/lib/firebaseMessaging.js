import { initializeApp, getApps, getApp } from "firebase/app";
import { getMessaging, getToken, onMessage, isSupported } from "firebase/messaging";
import api from "@/lib/axios";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
const FCM_TOKEN_STORAGE_KEY = "creatorlink_fcm_web_token";

function getFirebaseApp() {
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) return null;
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

/**
 * Requests browser notification permission, registers the service worker,
 * retrieves the FCM web token, and saves it via POST /api/users/fcm-token.
 */
export async function registerWebPushToken() {
  if (typeof window === "undefined") return null;
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return null;

  const supported = await isSupported().catch(() => false);
  if (!supported) return null;

  const app = getFirebaseApp();
  if (!app || !VAPID_KEY) return null;

  try {
    const permission =
      Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();

    if (permission !== "granted") return null;

    const swParams = new URLSearchParams({
      apiKey: firebaseConfig.apiKey || "",
      authDomain: firebaseConfig.authDomain || "",
      projectId: firebaseConfig.projectId || "",
      storageBucket: firebaseConfig.storageBucket || "",
      messagingSenderId: firebaseConfig.messagingSenderId || "",
      appId: firebaseConfig.appId || "",
    }).toString();

    const registration = await navigator.serviceWorker.register(
      `/firebase-messaging-sw.js?${swParams}`
    );
    await navigator.serviceWorker.ready;

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registration,
    });

    if (token) {
      await api.post("/users/fcm-token", { token, platform: "web" });
      localStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);
    }

    return token || null;
  } catch {
    return null;
  }
}

/**
 * Removes the stored FCM web token on logout via DELETE /api/users/fcm-token.
 */
export async function unregisterWebPushToken() {
  if (typeof window === "undefined") return;
  const token = localStorage.getItem(FCM_TOKEN_STORAGE_KEY);
  if (!token) return;

  try {
    await api.delete("/users/fcm-token", { data: { token } });
  } catch {
    // Ignore errors during logout cleanup
  } finally {
    localStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
  }
}

/**
 * Subscribes to foreground FCM messages when the tab is active.
 */
export async function subscribeForegroundMessages(callback) {
  if (typeof window === "undefined") return () => {};
  const supported = await isSupported().catch(() => false);
  if (!supported) return () => {};

  const app = getFirebaseApp();
  if (!app) return () => {};

  const messaging = getMessaging(app);
  return onMessage(messaging, (payload) => {
    if ("Notification" in window && Notification.permission === "granted") {
      const title = payload?.notification?.title || payload?.data?.title || "CreatorLink";
      const body = payload?.notification?.body || payload?.data?.body || "You have a new notification";
      const uniqueTag = payload?.data?.entityId
        ? `${payload.data.type || "notif"}-${payload.data.entityId}-${Date.now()}`
        : `notif-${Date.now()}`;
      const notification = new Notification(title, {
        body,
        icon: "/icon.svg",
        tag: uniqueTag,
      });
      notification.onclick = () => {
        window.focus();
        const rawDest = payload?.data?.destination || payload?.data?.url || "/";
        const destination =
          typeof rawDest === "string" && rawDest.startsWith("/") ? rawDest : "/";
        if (window.location.pathname + window.location.search !== destination) {
          window.location.href = destination;
        }
        notification.close();
      };
    }
    if (typeof callback === "function") {
      callback(payload);
    }
  });
}
