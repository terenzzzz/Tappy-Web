/** Backend base URL — configure via Vite env, not the UI. */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:3847"
).replace(/\/$/, "");

const DEFAULT_CLIENT_DOWNLOAD_URL = "https://github.com/terenzzzz/Tappy";

/** Official macOS client download URL (empty = hide download action). */
export const MACOS_DOWNLOAD_URL = String(
  import.meta.env.VITE_MACOS_DOWNLOAD_URL || DEFAULT_CLIENT_DOWNLOAD_URL
).trim();

/** Official Windows client download URL (empty = not available yet). */
export const WINDOWS_DOWNLOAD_URL = String(
  import.meta.env.VITE_WINDOWS_DOWNLOAD_URL || DEFAULT_CLIENT_DOWNLOAD_URL
).trim();
