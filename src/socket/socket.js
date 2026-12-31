import { io } from "socket.io-client";

let socket = null;
let activeToken = null;
const subscriptions = new Map();

function attachSubscriptions(instance) {
  for (const [event, handlers] of subscriptions) {
    for (const handler of handlers) instance.on(event, handler);
  }
}

export const initiateSocketConnection = (_userId, token) => {
  if (!token) return null;
  if (socket && activeToken === token) return socket;
  if (socket) socket.disconnect();
  activeToken = token;
  socket = io(import.meta.env.VITE_SERVER_URL || "https://for-us-799t.onrender.com", {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
  });
  attachSubscriptions(socket);
  return socket;
};

export const disconnectSocket = () => {
  if (socket) socket.disconnect();
  socket = null;
  activeToken = null;
  subscriptions.clear();
};

export const getSocket = () => socket;

export const subscribe = (event, callback) => {
  if (!subscriptions.has(event)) subscriptions.set(event, new Set());
  subscriptions.get(event).add(callback);
  socket?.on(event, callback);
  return () => unsubscribe(event, callback);
};

export const unsubscribe = (event, callback) => {
  subscriptions.get(event)?.delete(callback);
  if (subscriptions.get(event)?.size === 0) subscriptions.delete(event);
  socket?.off(event, callback);
};
