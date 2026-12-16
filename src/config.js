/** Backend base URL — configure via Vite env, not the UI. */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:3847"
).replace(/\/$/, "");

const DEFAULT_CLIENT_DOWNLOAD_URL = "https://github.com/terenzzzz/Tappy/releases";
const DEFAULT_MACOS_DOWNLOAD_URL =
  "https://github.com/terenzzzz/Tappy/releases/download/v1.0.0/Tappy-1.0.0.dmg";
const DEFAULT_WINDOWS_DOWNLOAD_URL =
  "https://github.com/terenzzzz/Tappy/releases/download/v1.0.0/Tappy_1.0.0_x64-setup.exe";

/** Releases page (all versions / platforms). */
export const CLIENT_DOWNLOAD_URL = String(
  import.meta.env.VITE_CLIENT_DOWNLOAD_URL || DEFAULT_CLIENT_DOWNLOAD_URL
).trim();

/** Direct installer download for macOS (.dmg). */
export const MACOS_DOWNLOAD_URL = String(
  import.meta.env.VITE_MACOS_DOWNLOAD_URL || DEFAULT_MACOS_DOWNLOAD_URL
).trim();

/** Direct installer download for Windows (.exe). */
export const WINDOWS_DOWNLOAD_URL = String(
  import.meta.env.VITE_WINDOWS_DOWNLOAD_URL || DEFAULT_WINDOWS_DOWNLOAD_URL
).trim();
