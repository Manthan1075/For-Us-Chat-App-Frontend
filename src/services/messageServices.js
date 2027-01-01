import { api } from "./api.js";

const failure = (error) => ({ success: false, message: error.response?.data?.message || error.message || "Something went wrong." });

export const sendMessage = async ({ text, conversationId, repliedOf }) => {
  try { return (await api.post("/api/v1/messages", { text, conversationId, repliedOf })).data; }
  catch (error) { return failure(error); }
};

export const getMessages = async ({ conversationId, limit = 20, before, after, isOnlyHighlighted }) => {
  try {
    const params = new URLSearchParams({ limit: String(limit) });
    if (before) params.set("before", before);
    if (after) params.set("after", after);
    if (isOnlyHighlighted) params.set("isOnlyHighlighted", "true");
    return (await api.get(`/api/v1/messages/${conversationId}/messages?${params}`)).data;
  } catch (error) { return failure(error); }
};

export const fetchMediaLibrary = async (filters = {}) => {
  try { return (await api.get("/api/v1/messages/media-library", { params: filters })).data; }
  catch (error) { return failure(error); }
};

export const markConversationRead = async (conversationId) => {
  try { return (await api.post(`/api/v1/messages/${conversationId}/read`)).data; }
  catch (error) { return failure(error); }
};

export const editMessage = async ({ text, messageId }) => {
  try { return (await api.put(`/api/v1/messages/${messageId}`, { text })).data; }
  catch (error) { return failure(error); }
};

export const deleteMessage = async ({ messageId }) => {
  try { return (await api.delete(`/api/v1/messages/${messageId}`)).data; }
  catch (error) { return failure(error); }
};

export const reactOnMessage = async ({ messageId, reaction }) => {
  try { return (await api.put(`/api/v1/messages/${messageId}/reaction`, { emoji: reaction ?? null })).data; }
  catch (error) { return failure(error); }
};

export const toggleHighlightMsg = async ({ messageId }) => {
  try { return (await api.put(`/api/v1/messages/${messageId}/highlight`)).data; }
  catch (error) { return failure(error); }
};

export const sendImage = async ({ conversationId, image, text = "", repliedOf }) => {
  try {
    const formData = new FormData();
    formData.append("image", image);
    formData.append("conversationId", conversationId);
    if (text) formData.append("text", text);
    if (repliedOf) formData.append("repliedOf", repliedOf);
    return (await api.post("/api/v1/messages/image", formData)).data;
  } catch (error) { return failure(error); }
};

export const sendDrawing = async ({ conversationId, image, repliedOf }) => {
  try {
    const blob = await (await fetch(image)).blob();
    const formData = new FormData();
    formData.append("image", blob, "drawing.jpg");
    formData.append("conversationId", conversationId);
    if (repliedOf) formData.append("repliedOf", repliedOf);
    return (await api.post("/api/v1/messages/drawing", formData)).data;
  } catch (error) { return failure(error); }
};
