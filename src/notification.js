import { deleteToken, getToken, onMessage } from "firebase/messaging";
import { toast } from "react-toastify";
import { api } from "./services/api.js";
import { firebaseConfig, getMessagingIfSupported } from "./firebase.js";

let foregroundListenerReady = false;
let messagingInstance = null;

export const listenForForegroundNotifications = async () => {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    messagingInstance = messagingInstance || await getMessagingIfSupported();
    if (!messagingInstance || foregroundListenerReady) return;
    onMessage(messagingInstance, (payload) => {
      const title = payload.notification?.title || "New message";
      const body = payload.notification?.body || "You received a new message.";
      toast.info(`${title}: ${body}`);
    });
    foregroundListenerReady = true;
  } catch (error) {
    console.warn("Could not start foreground notifications:", error.message);
  }
};

const registerServiceWorker = async () => {
  const config = encodeURIComponent(JSON.stringify(firebaseConfig));
  return navigator.serviceWorker.register(`/firebase-messaging-sw.js?firebaseConfig=${config}`);
};

export const enableNotification = async () => {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    return { success: false, message: "This browser does not support push notifications." };
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return { success: false, message: "Notification permission was not granted." };
    messagingInstance = await getMessagingIfSupported();
    if (!messagingInstance) return { success: false, message: "Push notifications are not supported in this browser." };
    const registration = await registerServiceWorker();
    const token = await getToken(messagingInstance, {
      vapidKey: import.meta.env.VITE_FIREBASE_VAPID,
      serviceWorkerRegistration: registration,
    });
    if (!token) return { success: false, message: "Could not register this device for notifications." };
    await api.post("/notification/subscribe", { token });
    await listenForForegroundNotifications();
    return { success: true };
  } catch (error) {
    return { success: false, message: error.response?.data?.message || error.message || "Could not enable notifications." };
  }
};

export const disableNotification = async () => {
  try {
    if (!messagingInstance) messagingInstance = await getMessagingIfSupported();
    if (messagingInstance) await deleteToken(messagingInstance);
    await api.delete("/notification/subscribe");
  } catch (error) {
    console.warn("Could not remove the notification subscription:", error.message);
  }
};
