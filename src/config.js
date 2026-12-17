/** Backend base URL — configure via Vite env, not the UI. */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:3847"
).replace(/\/$/, "");

const DEFAULT_CLIENT_DOWNLOAD_URL = "https://github.com/terenzzzz/Tappy/releases";

/** Releases page (all versions / platforms). */
export const CLIENT_DOWNLOAD_URL = String(
  import.meta.env.VITE_CLIENT_DOWNLOAD_URL || DEFAULT_CLIENT_DOWNLOAD_URL
).trim();

/**
 * Fallback installer URLs, used only until / unless GET /api/v1/releases answers
 * (the real URLs are configured in the backend .env, see src/releases.js).
 */
export const MACOS_DOWNLOAD_URL = String(
  import.meta.env.VITE_MACOS_DOWNLOAD_URL || CLIENT_DOWNLOAD_URL
).trim();

export const WINDOWS_DOWNLOAD_URL = String(
  import.meta.env.VITE_WINDOWS_DOWNLOAD_URL || CLIENT_DOWNLOAD_URL
).trim();
