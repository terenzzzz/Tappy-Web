/** Backend base URL — configure via Vite env, not the UI. */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:3847"
).replace(/\/$/, "");

const DEFAULT_CLIENT_DOWNLOAD_URL = "https://github.com/terenzzzz/Tappy/releases";

/** Unified client download / releases page. */
export const CLIENT_DOWNLOAD_URL = String(
  import.meta.env.VITE_CLIENT_DOWNLOAD_URL ||
    import.meta.env.VITE_MACOS_DOWNLOAD_URL ||
    import.meta.env.VITE_WINDOWS_DOWNLOAD_URL ||
    DEFAULT_CLIENT_DOWNLOAD_URL
).trim();

/** @deprecated Prefer CLIENT_DOWNLOAD_URL */
export const MACOS_DOWNLOAD_URL = CLIENT_DOWNLOAD_URL;

/** @deprecated Prefer CLIENT_DOWNLOAD_URL */
export const WINDOWS_DOWNLOAD_URL = CLIENT_DOWNLOAD_URL;
