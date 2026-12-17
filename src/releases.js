import { reactive } from "vue";
import { API_BASE_URL, CLIENT_DOWNLOAD_URL, MACOS_DOWNLOAD_URL, WINDOWS_DOWNLOAD_URL } from "./config.js";

/**
 * Latest client releases, served by the backend (GET /api/v1/releases) so that the
 * download URLs live in one place. Until the request finishes (or if it fails) the
 * static fallbacks from config.js are used.
 */
const state = reactive({
  macos: { version: "", url: MACOS_DOWNLOAD_URL },
  windows: { version: "", url: WINDOWS_DOWNLOAD_URL }
});

let pending = null;

export function loadReleases() {
  if (pending) return pending;
  pending = fetch(`${API_BASE_URL}/api/v1/releases`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      for (const platform of ["macos", "windows"]) {
        const item = data?.[platform];
        if (item?.url) {
          state[platform].url = item.url;
          state[platform].version = item.version || "";
        }
      }
    })
    .catch(() => {
      /* keep fallbacks */
    });
  return pending;
}

/** Reactive { macos: { version, url }, windows: { version, url } }. */
export const releases = state;

export { CLIENT_DOWNLOAD_URL };
