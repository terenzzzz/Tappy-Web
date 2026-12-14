const API_KEY_KEY = "tappy.apiKey";
const TOKEN_KEY = "tappy.token";
const USERNAME_KEY = "tappy.username";

export function loadSettings() {
  return {
    apiKey: localStorage.getItem(API_KEY_KEY) || "",
    token: localStorage.getItem(TOKEN_KEY) || "",
    username: localStorage.getItem(USERNAME_KEY) || ""
  };
}

export function saveSettings(settings) {
  localStorage.setItem(API_KEY_KEY, settings.apiKey.trim());
  localStorage.setItem(TOKEN_KEY, settings.token.trim());
  localStorage.setItem(USERNAME_KEY, settings.username.trim());
  localStorage.removeItem("tappy.serverUrl");
  localStorage.removeItem("tappy.mode");
}

/** Web session is driven by JWT token; apiKey is the shared client credential. */
export function isLoggedIn(settings = loadSettings()) {
  return Boolean(settings.token);
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USERNAME_KEY);
  localStorage.removeItem(API_KEY_KEY);
}
