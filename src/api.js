import { API_BASE_URL } from "./config.js";
import { loadSettings } from "./settings.js";

function authHeaders(settings = loadSettings()) {
  // Prefer JWT session token for the web dashboard.
  if (settings.token) {
    return { Authorization: `Bearer ${settings.token}` };
  }
  if (settings.apiKey) {
    return {
      "X-Api-Key": settings.apiKey,
      Authorization: `Bearer ${settings.apiKey}`
    };
  }
  return {};
}

function apiPath(path) {
  if (path.startsWith("/api/v1/")) return path;
  if (path === "/api/status" || path === "/api/health") return "/api/health";
  if (path.startsWith("/api/")) return `/api/v1/${path.slice(5)}`;
  return path;
}

async function readErrorMessage(res) {
  const data = await res.json().catch(() => null);
  if (data && typeof data === "object") {
    return data.message || data.error || null;
  }
  return null;
}

export function humanizeError(err, fallback = "请求失败") {
  const raw = err instanceof Error ? err.message : String(err || "");
  if (!raw) return fallback;
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(raw)) {
    return "无法连接服务器，请确认后端已启动";
  }
  return raw;
}

async function getJSON(path, settings = loadSettings()) {
  const url = `${API_BASE_URL}${apiPath(path)}`;
  let res;
  try {
    res = await fetch(url, { headers: { ...authHeaders(settings) } });
  } catch (err) {
    throw new Error(humanizeError(err));
  }
  if (!res.ok) {
    const message = await readErrorMessage(res);
    throw new Error(message || `请求失败（${res.status}）`);
  }
  return res.json();
}

export async function fetchStatus() {
  const settings = loadSettings();
  const health = await getJSON("/api/health", settings);
  try {
    const me = await getJSON("/api/v1/users/current", settings);
    const summary = await getJSON("/api/v1/summary", settings);
    return {
      ok: true,
      service: health.service,
      todayTotal: summary.total,
      day: summary.day,
      username: me.username || settings.username
    };
  } catch {
    return {
      ok: health.ok,
      service: health.service,
      error: "服务器可达，但未登录或凭证无效"
    };
  }
}

export function fetchSummary(day) {
  const q = day ? `?day=${encodeURIComponent(day)}` : "";
  return getJSON(`/api/summary${q}`);
}

export function fetchCounts(day) {
  const q = day ? `?day=${encodeURIComponent(day)}` : "";
  return getJSON(`/api/counts${q}`);
}

export function fetchCombos(day, top = 20) {
  const params = new URLSearchParams();
  if (day) params.set("day", day);
  if (top) params.set("top", String(top));
  const q = params.toString();
  return getJSON(`/api/combos${q ? `?${q}` : ""}`);
}

export function fetchHistory(from, to) {
  return getJSON(
    `/api/history?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
  );
}

export function fetchKeyHistory(keyCode, from, to) {
  return getJSON(
    `/api/key/${keyCode}/history?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
  );
}

async function postAuth(path, body) {
  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  } catch (err) {
    throw new Error(humanizeError(err));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `请求失败（${res.status}）`);
  }
  return data;
}

export function signup(username, password, email) {
  return postAuth("/api/v1/signup", {
    username,
    password,
    email: email || undefined
  });
}

export function login(username, password) {
  return postAuth("/api/v1/login", { username, password });
}

export async function fetchApiKey() {
  const settings = loadSettings();
  let res;
  try {
    res = await fetch(`${API_BASE_URL}/api/v1/users/current/api_key`, {
      headers: { ...authHeaders(settings) }
    });
  } catch (err) {
    throw new Error(humanizeError(err));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `请求失败（${res.status}）`);
  }
  return data;
}

export async function rotateApiKey() {
  const settings = loadSettings();
  let res;
  try {
    res = await fetch(`${API_BASE_URL}/api/v1/users/current/api_key/rotate`, {
      method: "POST",
      headers: { ...authHeaders(settings) }
    });
  } catch (err) {
    throw new Error(humanizeError(err));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `请求失败（${res.status}）`);
  }
  return data;
}

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function offsetDay(day, days) {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  const yy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function formatNumber(n) {
  return new Intl.NumberFormat("zh-CN").format(n);
}
