import { api } from "./api.js";

const failure = (error) => ({ success: false, message: error.response?.data?.message || error.message || "Something went wrong." });

export const fetchConversations = async () => {
  try { return (await api.get("/api/v1/conversations")).data; }
  catch (error) { return failure(error); }
};

export const fetchConversation = async (conversationId) => {
  try { return (await api.get(`/api/v1/conversations/${conversationId}`)).data; }
  catch (error) { return failure(error); }
};

export const openDirectConversation = async (userId) => {
  try { return (await api.post(`/api/v1/conversations/direct/${userId}`)).data; }
  catch (error) { return failure(error); }
};

export const createGroupConversation = async ({ title, participantIds }) => {
  try { return (await api.post("/api/v1/conversations/groups", { title, participantIds })).data; }
  catch (error) { return failure(error); }
};

export const deleteGroupConversation = async (conversationId) => {
  try { return (await api.delete(`/api/v1/conversations/groups/${conversationId}`)).data; }
  catch (error) { return failure(error); }
};
