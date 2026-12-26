importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const urlParams = new URLSearchParams(self.location.search);

const firebaseConfig = {
  apiKey: urlParams.get("apiKey") || "",
  authDomain: urlParams.get("authDomain") || "",
  projectId: urlParams.get("projectId") || "",
  storageBucket: urlParams.get("storageBucket") || "",
  messagingSenderId: urlParams.get("messagingSenderId") || "",
  appId: urlParams.get("appId") || "",
};

if (firebaseConfig.apiKey && firebaseConfig.projectId) {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    console.log("[SW] Background push received:", payload);
    const title = payload?.notification?.title || payload?.data?.title || "CreatorLink";
    const body = payload?.notification?.body || payload?.data?.body || "You have a new notification";
    const uniqueTag = payload?.data?.entityId
      ? `${payload.data.type || "notif"}-${payload.data.entityId}-${Date.now()}`
      : `notif-${Date.now()}`;
    const options = {
      body,
      icon: "/icon.svg",
      tag: uniqueTag,
      renotify: true,
      requireInteraction: false,
      data: payload?.data || {},
    };
    self.registration.showNotification(title, options);
  });
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawDest =
    event.notification?.data?.destination || event.notification?.data?.url || "/";
  const targetUrl = new URL(rawDest, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      const exactMatch = clientList.find((client) => client.url === targetUrl);
      const sameOriginClient =
        exactMatch || clientList.find((client) => client.url.startsWith(self.location.origin));

      if (sameOriginClient && "focus" in sameOriginClient) {
        return sameOriginClient.focus().then((focusedClient) => {
          if (focusedClient && focusedClient.url !== targetUrl && "navigate" in focusedClient) {
            return focusedClient.navigate(targetUrl);
          }
          return focusedClient;
        });
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
