import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_SERVER_URL || "https://for-us-799t.onrender.com",
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("for-us-session-token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use((response) => response, (error) => {
  if (error.response?.status === 401 && !String(error.config?.url || "").includes("/login")) {
    clearStoredSession();
    window.dispatchEvent(new Event("for-us-unauthorized"));
  }
  return Promise.reject(error);
});

export const getStoredSession = () => ({
  token: sessionStorage.getItem("for-us-session-token"),
  user: (() => {
    try { return JSON.parse(sessionStorage.getItem("for-us-session-user") || "null"); }
    catch { return null; }
  })(),
});

export const saveStoredSession = ({ token, user }) => {
  sessionStorage.setItem("for-us-session-token", token);
  sessionStorage.setItem("for-us-session-user", JSON.stringify(user));
};

export const clearStoredSession = () => {
  sessionStorage.removeItem("for-us-session-token");
  sessionStorage.removeItem("for-us-session-user");
};
