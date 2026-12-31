importScripts("https://www.gstatic.com/firebasejs/12.7.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.7.0/firebase-messaging-compat.js");

const encodedConfig = new URL(self.location.href).searchParams.get("firebaseConfig");
if (encodedConfig) {
  try {
    firebase.initializeApp(JSON.parse(encodedConfig));
    const messaging = firebase.messaging();
    messaging.onBackgroundMessage((payload) => {
      const title = payload.notification?.title || "New message";
      const conversationId = payload.data?.conversationId;
      const url = payload.data?.url || (conversationId ? `/chat/${conversationId}` : "/");
      return self.registration.showNotification(title, {
        body: payload.notification?.body || "You received a new message.",
        icon: "/assets/Logo.png",
        tag: payload.data?.messageId || `message-${Date.now()}`,
        data: { url },
      });
    });
  } catch (error) {
    console.error("Firebase messaging worker could not start:", error);
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (existing) {
      await existing.focus();
      if ("navigate" in existing) await existing.navigate(url);
      return;
    }
    await clients.openWindow(url);
  })());
});
