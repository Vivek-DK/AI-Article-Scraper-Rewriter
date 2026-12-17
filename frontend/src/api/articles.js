import axios from "axios";
import { readNdjson } from "../lib/ndjson";

const SERVER = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD
    ? "https://beyondchatsassignment.onrender.com"
    : "http://localhost:8080")
).replace(/\/$/, "");

export const IS_LOCAL = /\/\/(localhost|127\.0\.0\.1)/.test(SERVER);

const API_BASE = `${SERVER}/api/articles`;

export const getArticles = (timeout) =>
  axios.get(API_BASE, { timeout }).then((res) => {
    if (!Array.isArray(res.data)) throw new Error("Unexpected answer from the server.");
    return res.data;
  });

export const createArticle = (data) =>
  axios.post(API_BASE, data).then((res) => res.data);

export const updateArticle = (id, data) =>
  axios.put(`${API_BASE}/${id}`, data).then((res) => res.data);

export const deleteArticle = (id) => axios.delete(`${API_BASE}/${id}`);

// Reports each step through onEvent. Ends with a "done" or "error" event.
export async function rewriteArticle(id, onEvent) {
  const res = await fetch(`${API_BASE}/${id}/rewrite/stream`, { method: "POST" });
  const type = res.headers.get("content-type") || "";

  if (type.includes("ndjson")) {
    for await (const event of readNdjson(res.body)) {
      onEvent(event);
      if (event.type === "done" || event.type === "error") return;
    }
    throw new Error("stream ended early");
  }

  // A backend without the stream answers 404 with an HTML page.
  if (res.status === 404 && !type.includes("json")) {
    onEvent({ type: "fallback" });
    try {
      await axios.post(`${API_BASE}/${id}/rewrite`);
      onEvent({ type: "done" });
    } catch (err) {
      if (!err.response) throw err;
      onEvent({ type: "error", message: errorMessage(err, "The rewrite failed.") });
    }
    return;
  }

  const body = await res.json().catch(() => ({}));
  onEvent({ type: "error", message: body.message || "The rewrite failed." });
}

export function errorMessage(err, fallback) {
  const data = err.response?.data;
  const text = data?.error || data?.message;
  if (/E11000/.test(text)) return "An article with this source URL already exists.";
  if (text) return text;
  return err.response ? fallback : `${fallback} The server could not be reached.`;
}
