/** Backend base URL — configure via Vite env, not the UI. */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:3847"
).replace(/\/$/, "");
