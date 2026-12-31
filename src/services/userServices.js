import axios from "axios";
import { api } from "./api.js";

const failure = (error) => ({
  success: false,
  message: error.response?.data?.message || error.message || "Something went wrong.",
});

export const checkServerStatus = async () => {
  try { return (await axios.get(`${import.meta.env.VITE_SERVER_URL || "https://for-us-799t.onrender.com"}/check-status`, { timeout: 10000 })).data; }
  catch (error) { return failure(error); }
};

export const createUser = async ({ username, password }) => {
  try { return (await api.post("/api/v1/users/register", { username, password })).data; }
  catch (error) { return failure(error); }
};

export const loginUser = async ({ username, password }) => {
  try { return (await api.post("/api/v1/users/login", { username, password })).data; }
  catch (error) { return failure(error); }
};

export const getCurrentUser = async () => (await api.get("/api/v1/users/me")).data;
export const logoutUser = async () => (await api.post("/api/v1/users/logout")).data;

export const fetchProfile = async (userId) => {
  try { return (await api.get(`/api/v1/users/get-profile/${userId}`)).data; }
  catch (error) { return failure(error); }
};

export const fetchAllUsers = async () => {
  try { return (await api.get("/api/v1/users/get-all-users")).data; }
  catch (error) { return failure(error); }
};

export const editProfile = async ({ userId, username, bio, profilePhoto }) => {
  try {
    const formData = new FormData();
    if (username !== undefined) formData.append("username", username);
    if (bio !== undefined) formData.append("bio", bio);
    if (profilePhoto instanceof File) formData.append("profilePhoto", profilePhoto);
    return (await api.put(`/api/v1/users/update-profile/${userId}`, formData)).data;
  } catch (error) { return failure(error); }
};

export const toggleNotification = async (_userId, enabled) => {
  try { return (await api.put("/api/v1/users/notification-preference", { enabled })).data; }
  catch (error) { return failure(error); }
};

export const deleteUser = async (userId) => {
  try { return (await api.delete(`/api/v1/users/delete-user/${userId}`)).data; }
  catch (error) { return failure(error); }
};

export const updatePassword = async ({ oldPassword, newPassword }) => {
  try { return (await api.put("/api/v1/users/change-password", { oldPassword, newPassword })).data; }
  catch (error) { return failure(error); }
};
