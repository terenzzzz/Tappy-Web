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

/** Probe public health + optional session for the status page. */
export async function probeSystemStatus() {
  const settings = loadSettings();
  const checkedAt = new Date().toISOString();
  const checks = [];

  const apiStarted = performance.now();
  let health = null;
  let apiError = null;
  let apiLatencyMs = null;
  try {
    const url = `${API_BASE_URL}${apiPath("/api/health")}`;
    const res = await fetch(url);
    apiLatencyMs = Math.round(performance.now() - apiStarted);
    health = await res.json().catch(() => null);
    if (!res.ok) {
      apiError = (health && (health.message || health.error)) || `HTTP ${res.status}`;
    }
  } catch (err) {
    apiLatencyMs = Math.round(performance.now() - apiStarted);
    apiError = humanizeError(err);
  }

  checks.push({
    id: "api",
    name: "API 服务",
    ok: Boolean(health?.ok) && !apiError,
    detail: apiError
      ? apiError
      : health?.service
        ? `${health.service} · v${health.version || "?"}`
        : "已响应",
    latencyMs: apiLatencyMs
  });

  checks.push({
    id: "database",
    name: "数据库",
    ok: health?.database === "ok",
    detail: !health
      ? "无法检测（API 不可达）"
      : health.database === "ok"
        ? health.dbLatencyMs != null
          ? `MongoDB 正常 · ${health.dbLatencyMs} ms`
          : "MongoDB 正常"
        : "MongoDB 不可用",
    latencyMs: health?.dbLatencyMs ?? null
  });

  const hasSession = Boolean(settings.token || settings.apiKey);
  if (hasSession) {
    const authStarted = performance.now();
    let authOk = false;
    let authDetail = "";
    let authLatencyMs = null;
    try {
      const me = await getJSON("/api/v1/users/current", settings);
      authLatencyMs = Math.round(performance.now() - authStarted);
      authOk = true;
      authDetail = me.username ? `已登录 · ${me.username}` : "会话有效";
    } catch (err) {
      authLatencyMs = Math.round(performance.now() - authStarted);
      authDetail = humanizeError(err, "会话无效或已过期");
    }
    checks.push({
      id: "session",
      name: "登录会话",
      ok: authOk,
      detail: authDetail,
      latencyMs: authLatencyMs
    });
  } else {
    checks.push({
      id: "session",
      name: "登录会话",
      ok: null,
      detail: "未登录（跳过）",
      latencyMs: null
    });
  }

  const actionable = checks.filter((c) => c.ok !== null);
  const allOk = actionable.length > 0 && actionable.every((c) => c.ok);
  const anyFail = actionable.some((c) => c.ok === false);
  const anyOk = actionable.some((c) => c.ok);
  const degraded = !allOk && anyFail && anyOk;
  const tone = allOk ? "ok" : degraded ? "degraded" : "down";

  return {
    ok: allOk,
    degraded,
    tone,
    checkedAt,
    health,
    apiBaseUrl: API_BASE_URL,
    checks
  };
}

function withDevice(params, deviceId) {
  if (deviceId) params.set("device", deviceId);
  return params;
}

export function fetchDevices() {
  return getJSON("/api/devices");
}

export function fetchSummary(day, deviceId) {
  const params = new URLSearchParams();
  if (day) params.set("day", day);
  withDevice(params, deviceId);
  const q = params.toString();
  return getJSON(`/api/summary${q ? `?${q}` : ""}`);
}

export function fetchCounts(day, deviceId) {
  const params = new URLSearchParams();
  if (day) params.set("day", day);
  withDevice(params, deviceId);
  const q = params.toString();
  return getJSON(`/api/counts${q ? `?${q}` : ""}`);
}

export function fetchCombos(day, top = 20, deviceId) {
  const params = new URLSearchParams();
  if (day) params.set("day", day);
  if (top) params.set("top", String(top));
  withDevice(params, deviceId);
  const q = params.toString();
  return getJSON(`/api/combos${q ? `?${q}` : ""}`);
}

export function fetchHistory(from, to, deviceId) {
  const params = new URLSearchParams();
  params.set("from", from);
  params.set("to", to);
  withDevice(params, deviceId);
  return getJSON(`/api/history?${params}`);
}

export function fetchKeyHistory(keyCode, from, to, deviceId) {
  const params = new URLSearchParams();
  params.set("from", from);
  params.set("to", to);
  withDevice(params, deviceId);
  return getJSON(`/api/key/${keyCode}/history?${params}`);
}

export function fetchMouse(day, deviceId) {
  const params = new URLSearchParams();
  if (day) params.set("day", day);
  withDevice(params, deviceId);
  const q = params.toString();
  return getJSON(`/api/mouse${q ? `?${q}` : ""}`);
}

export function fetchMouseHistory(from, to, deviceId) {
  const params = new URLSearchParams();
  params.set("from", from);
  params.set("to", to);
  withDevice(params, deviceId);
  return getJSON(`/api/mouse/history?${params}`);
}

export function fetchCurrentUser() {
  return getJSON("/api/v1/users/current");
}

/** period: "day" | "week" (last 7 days ending at `day`). */
/** metric: "keyboard" (keystrokes) | "mouse" (clicks). */
export function fetchLeaderboard(period = "day", day = todayISO(), limit = 50, metric = "keyboard") {
  const params = new URLSearchParams({ period, day, limit: String(limit), metric });
  return getJSON(`/api/v1/leaderboard?${params}`);
}

/** Partial update: { optIn?: boolean, anonymous?: boolean }. */
export async function updateLeaderboardSettings({ optIn, anonymous }) {
  const body = {};
  if (typeof optIn === "boolean") body.opt_in = optIn;
  if (typeof anonymous === "boolean") body.anonymous = anonymous;

  let res;
  try {
    res = await fetch(`${API_BASE_URL}/api/v1/users/current/leaderboard`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(body)
    });
  } catch (err) {
    throw new Error(humanizeError(err));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `请求失败（${res.status}）`);
  }
  return data.leaderboard;
}

/** Desktop client login, step 1: returns { redirect_url, expires_in } (needs a web session). */
export async function authorizeClient({ redirectUri, state, codeChallenge }) {
  let res;
  try {
    res = await fetch(`${API_BASE_URL}/api/v1/client_auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({
        redirect_uri: redirectUri,
        state,
        code_challenge: codeChallenge,
        code_challenge_method: "S256"
      })
    });
  } catch (err) {
    throw new Error(humanizeError(err));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || data.error || `请求失败（${res.status}）`);
    err.status = res.status;
    throw err;
  }
  return data;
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
