import axios from "./axios";
import { getSessionToken, isTokenExpired } from "../utils/authToken";

const getAuthConfig = () => {
  const token = getSessionToken();
  if (!token || isTokenExpired(token)) throw new Error("Sesión expirada");
  return { headers: { Authorization: "Bearer " + token } };
};

export const obtenerPosts = ({ page = 1, limit = 20, postId } = {}) =>
  axios.get("/posts", { params: { page, limit, ...(postId ? { postId } : {}) } });

export const obtenerFeedPosts = ({ cursor, limit = 15 } = {}) =>
  axios.get("/posts/feed", { params: {
    limit,
    ...(cursor?.createdAt && cursor?.id ? { cursorDate: cursor.createdAt, cursorId: cursor.id } : {}),
  } });

export const obtenerComentariosPost = (postId) => axios.get(`/posts/${postId}/comentarios`);

export const crearPost = (data, token) =>
  axios.post("/posts", data, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const subirMediaPost = (file, token, onProgress) => {
  const formData = new FormData();
  formData.append("media", file);
  return axios.post("/posts/upload-media", formData, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "multipart/form-data",
    },
    onUploadProgress: (event) => {
      if (!event?.total || typeof onProgress !== "function") return;
      const progress = Math.min(100, Math.round((event.loaded * 100) / event.total));
      onProgress(progress);
    },
  });
};

export const toggleLikePost = (postId, token) =>
  axios.post(`/posts/${postId}/like`, {}, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const comentarPost = (postId, texto, token) =>
  axios.post(
    `/posts/${postId}/comentar`,
    { texto },
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

export const eliminarPost = (postId, token) =>
  axios.delete(`/posts/${postId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const eliminarComentarioPost = (postId, commentId, token) =>
  axios.delete(`/posts/${postId}/comentarios/${commentId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

export const reportPost = (postId, reason) =>
  axios.post(`/posts/${postId}/reportar`, { reason }, getAuthConfig());

export const reportGroupPost = (groupId, postId, reason) =>
  axios.post(`/grupos/${groupId}/post/${postId}/reportar`, { reason }, getAuthConfig());
