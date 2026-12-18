/**
 * Render a shareable report card (PNG) with a corner Tappy mark.
 * Supports single-day / date-range and keyboard / mouse / both.
 */

import {
  fetchCombos,
  fetchCounts,
  fetchHistory,
  fetchMouse,
  fetchMouseHistory,
  fetchSummary,
  offsetDay
} from "./api.js";
import { deviceTitle, platformLabel } from "./devices.js";
import {
  detectBrowserPlatform,
  getKeyboardRows,
  normalizePlatform
} from "./keyboardLayout.js";
import { buildMouseParts } from "./mouseParts.js";

const W = 1080;
/** Retina export scale — layout stays at W, pixels are W * SCALE. */
const EXPORT_SCALE = 2;
/** Outer page margin around the card — 0 so the PNG is just the report. */
const PAD = 0;
const CARD_INSET = 44;
const FONT =
  "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Segoe UI', 'PingFang SC', sans-serif";

const HEAT = ["#e8e8ed", "#c9ddf7", "#8bb8ef", "#4a8fe0", "#0071e3"];

const COLORS = {
  bg: "#ffffff",
  surface: "#ffffff",
  soft: "#f8fafc",
  text: "#1d1d1f",
  secondary: "#86868b",
  muted: "#aeaeb2",
  accent: "#0071e3",
  divider: "rgba(0, 0, 0, 0.08)",
  track: "#e8e8ed",
  bar: "#0071e3",
  deviceBars: ["#0071e3", "#5ac8fa", "#64d2ff", "#8e8e93", "#aeaeb2"],
  trackAccent: "rgba(0, 113, 227, 0.16)"
};

function formatNumber(n) {
  return new Intl.NumberFormat("zh-CN").format(Number(n) || 0);
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("logo load failed"));
    img.src = src;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fillRoundRect(ctx, x, y, w, h, r, fill) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function formatDayShort(iso) {
  const [, m, d] = iso.split("-").map(Number);
  return `${m}月${d}日`;
}

function formatRangeLabel(from, to) {
  if (from === to) {
    const [y, m, d] = from.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const weeks = ["日", "一", "二", "三", "四", "五", "六"];
    return `${m}月${d}日 · 周${weeks[date.getDay()]}`;
  }
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const days =
    Math.round(
      (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000
    ) + 1;
  return `${formatDayShort(from)} — ${formatDayShort(to)} · ${days} 天`;
}

function reportTitle(view) {
  if (view === "mouse") return "鼠标报告";
  if (view === "both") return "综合报告";
  return "键盘报告";
}

function eachDay(from, to) {
  const days = [];
  let cur = from;
  while (cur <= to) {
    days.push(cur);
    cur = offsetDay(cur, 1);
  }
  return days;
}

function mergeRanked(items, idKey, nameKey, limit) {
  const map = new Map();
  for (const item of items) {
    const id = item[idKey];
    const prev = map.get(id);
    if (prev) {
      prev.count += Number(item.count) || 0;
      if (item[nameKey]) prev[nameKey] = item[nameKey];
    } else {
      map.set(id, {
        [idKey]: id,
        [nameKey]: item[nameKey],
        count: Number(item.count) || 0
      });
    }
  }
  return [...map.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

function accumulateDeviceTotals(rows) {
  const map = new Map();
  for (const row of rows || []) {
    const id = row.deviceId || "default";
    const total = Number(row.total) || 0;
    map.set(id, (map.get(id) || 0) + total);
  }
  return map;
}

function mergeDeviceShare(rows, devices) {
  const totals = accumulateDeviceTotals(rows);
  const list = [...totals.entries()]
    .map(([deviceId, total]) => ({ deviceId, total }))
    .filter((r) => r.total > 0);
  const all = list.reduce((s, r) => s + r.total, 0);
  if (all <= 0) return [];
  return list
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)
    .map((row) => {
      const meta = devices.find((d) => d.deviceId === row.deviceId) || {
        deviceId: row.deviceId
      };
      return {
        name: deviceTitle(meta),
        platform: platformLabel(meta.platform) || "",
        platformRaw: String(meta.platform || ""),
        total: row.total,
        share: row.total / all,
        percent: Math.round((row.total / all) * 100)
      };
    });
}

function zeroShareClone(items) {
  return items.map((row) => ({
    ...row,
    total: 0,
    share: 0,
    percent: 0
  }));
}

/** Dashboard-style groups: keyboard and/or mouse device shares. */
function buildDeviceShareGroups(view, keyboardRows, mouseRows, devices) {
  if (view === "both") {
    const keyboard = mergeDeviceShare(keyboardRows, devices);
    const mouse = mergeDeviceShare(mouseRows, devices);
    if (keyboard.length <= 1 && mouse.length <= 1) return [];
    // Keep both columns so 按键 | 鼠标 stay side-by-side.
    return [
      {
        title: "按键",
        items: keyboard.length ? keyboard : zeroShareClone(mouse)
      },
      {
        title: "鼠标",
        items: mouse.length ? mouse : zeroShareClone(keyboard)
      }
    ];
  }
  if (view === "mouse") {
    const items = mergeDeviceShare(mouseRows, devices);
    return items.length > 1 ? [{ title: "", items }] : [];
  }
  const items = mergeDeviceShare(keyboardRows, devices);
  return items.length > 1 ? [{ title: "", items }] : [];
}

function mouseByDeviceRows(mouse) {
  return (mouse?.byDevice || []).map((row) => ({
    deviceId: row.deviceId,
    total: Number(row.clicks) || 0
  }));
}

const PLATFORM_ICONS = {
  apple: {
    d: "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701",
    viewBox: [-1.5, -1.5, 27, 27]
  },
  windows: {
    d: "M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.9-1.801",
    viewBox: [-2, -2, 28, 28]
  },
  linux: {
    d: "M4 3h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2.3 5.3a1 1 0 0 0 0 1.4L8.6 12l-2.3 2.3a1 1 0 1 0 1.4 1.4l3-3a1 1 0 0 0 0-1.4l-3-3a1 1 0 0 0-1.4 0zM12 15a1 1 0 1 0 0 2h5a1 1 0 1 0 0-2z",
    viewBox: [1, 1, 22, 22]
  }
};

function platformIconKind(platform) {
  const p = String(platform || "").toLowerCase();
  if (/mac|darwin|os\s?x|ios/.test(p)) return "apple";
  if (/win/.test(p)) return "windows";
  if (/linux|ubuntu|debian|arch/.test(p)) return "linux";
  return "";
}

function drawPlatformIcon(ctx, platform, x, y, size, color = COLORS.secondary) {
  const kind = platformIconKind(platform);
  const icon = PLATFORM_ICONS[kind];
  if (!icon) return false;
  const [vx, vy, vw, vh] = icon.viewBox;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / vw, size / vh);
  ctx.translate(-vx, -vy);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(icon.d));
  ctx.restore();
  return true;
}

/** Dashboard device-share row: name · logo+platform | track | count */
function drawDeviceShareRow(ctx, x, y, w, row) {
  const nameW = Math.min(150, Math.max(96, w * 0.32));
  const countW = 56;
  const gap = 8;
  const trackX = x + nameW + gap;
  const trackW = Math.max(36, w - nameW - countW - gap * 2);
  const countX = x + w;
  const iconSize = 12;

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = COLORS.text;
  ctx.font = `600 13px ${FONT}`;
  let name = String(row.name || "");
  while (name.length > 1 && ctx.measureText(name).width > nameW) {
    name = `${name.slice(0, -2)}…`;
  }
  ctx.fillText(name, x, y + 12);

  let platformX = x;
  if (drawPlatformIcon(ctx, row.platformRaw || row.platform, x, y + 16, iconSize)) {
    platformX = x + iconSize + 5;
  }
  if (row.platform) {
    ctx.fillStyle = COLORS.secondary;
    ctx.font = `500 11px ${FONT}`;
    ctx.fillText(row.platform, platformX, y + 27);
  }

  const trackY = y + 13;
  fillRoundRect(ctx, trackX, trackY, trackW, 8, 4, COLORS.trackAccent);
  const fillW = Math.max(row.share > 0 ? 6 : 0, trackW * (row.share || 0));
  if (fillW > 0) {
    fillRoundRect(ctx, trackX, trackY, fillW, 8, 4, COLORS.accent);
  }

  ctx.fillStyle = COLORS.text;
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(formatNumber(row.total), countX, trackY + 4);
}

function measureGroupBlockHeight(group) {
  const rowH = 40;
  return (group.title ? 20 : 0) + group.items.length * rowH;
}

function emptyMouse() {
  return {
    clicks: {
      total: 0,
      left: 0,
      right: 0,
      middle: 0,
      back: 0,
      forward: 0,
      other: 0,
      double: 0
    },
    scroll: { total: 0, up: 0, down: 0 },
    distancePx: 0
  };
}

function aggregateMouseHistory(days) {
  const mouse = emptyMouse();
  for (const d of days) {
    mouse.clicks.total += Number(d.clicks) || 0;
    mouse.clicks.left += Number(d.clicksLeft) || 0;
    mouse.clicks.right += Number(d.clicksRight) || 0;
    mouse.clicks.middle += Number(d.clicksMiddle) || 0;
    mouse.clicks.back += Number(d.clicksBack) || 0;
    mouse.clicks.forward += Number(d.clicksForward) || 0;
    mouse.clicks.other += Number(d.clicksOther) || 0;
    mouse.clicks.double += Number(d.clicksDouble) || 0;
    mouse.scroll.total += Number(d.scroll) || 0;
    mouse.scroll.up += Number(d.scrollUp) || 0;
    mouse.scroll.down += Number(d.scrollDown) || 0;
    mouse.distancePx += Number(d.distancePx) || 0;
  }
  return mouse;
}

function deviceLabelFrom(devices, deviceId) {
  if (!deviceId) return "全部设备";
  const meta = devices.find((d) => d.deviceId === deviceId);
  if (!meta) return deviceId;
  const name = deviceTitle(meta);
  const platform = platformLabel(meta.platform);
  return platform ? `${name} · ${platform}` : name;
}

function resolvePlatform(devices, deviceId) {
  if (deviceId) {
    const meta = devices.find((d) => d.deviceId === deviceId);
    const p = normalizePlatform(meta?.platform);
    if (p) return p;
  } else {
    const set = new Set(
      devices.map((d) => normalizePlatform(d.platform)).filter(Boolean)
    );
    if (set.size === 1) return set.values().next().value;
  }
  return detectBrowserPlatform() || "macos";
}

function heatLevel(count, max) {
  if (count <= 0 || max <= 0) return 0;
  const ratio = count / max;
  if (ratio < 0.15) return 1;
  if (ratio < 0.35) return 2;
  if (ratio < 0.65) return 3;
  return 4;
}

function mergeKeyCounts(rows) {
  const map = new Map();
  for (const keys of rows) {
    for (const k of keys || []) {
      const code = k.keyCode;
      const prev = map.get(code);
      if (prev) {
        prev.count += Number(k.count) || 0;
        if (k.keyName) prev.keyName = k.keyName;
      } else {
        map.set(code, {
          keyCode: code,
          keyName: k.keyName,
          count: Number(k.count) || 0
        });
      }
    }
  }
  return [...map.values()];
}

/**
 * Fetch and assemble report payload from export dialog config.
 */
export async function buildReportPayload(cfg) {
  const from = cfg.from;
  const to = cfg.to;
  const view = cfg.view === "mouse" || cfg.view === "both" ? cfg.view : "keyboard";
  const deviceId = cfg.deviceId || undefined;
  const devices = Array.isArray(cfg.devices) ? cfg.devices : [];
  const single = from === to;
  const wantKeyboard = view === "keyboard" || view === "both";
  const wantMouse = view === "mouse" || view === "both";

  let keyboardTotal = 0;
  let topKeys = [];
  let combos = [];
  let keyCounts = [];
  let mouse = null;
  let keyboardShareRows = [];
  let mouseShareRows = [];
  let keyboardHistoryDays = null;
  let mouseHistoryDays = null;
  const platform = resolvePlatform(devices, cfg.deviceId || "");

  if (wantKeyboard) {
    if (single) {
      const [summary, comboRes, countsRes] = await Promise.all([
        fetchSummary(from, deviceId),
        fetchCombos(from, 20, deviceId),
        fetchCounts(from, deviceId).catch(() => ({ keys: [] }))
      ]);
      keyboardTotal = Number(summary?.total) || 0;
      topKeys = Array.isArray(summary?.top) ? summary.top.slice(0, 5) : [];
      combos = Array.isArray(comboRes?.combos) ? comboRes.combos.slice(0, 4) : [];
      keyCounts = Array.isArray(countsRes?.keys) ? countsRes.keys : [];
      if (!deviceId && Array.isArray(summary?.byDevice)) {
        keyboardShareRows = summary.byDevice;
      }
    } else {
      const days = eachDay(from, to);
      const [history, countRows, comboRows, summaryRows] = await Promise.all([
        fetchHistory(from, to, deviceId),
        Promise.all(days.map((d) => fetchCounts(d, deviceId).catch(() => ({ keys: [] })))),
        Promise.all(
          days.map((d) => fetchCombos(d, 20, deviceId).catch(() => ({ combos: [] })))
        ),
        !deviceId
          ? Promise.all(
              days.map((d) =>
                fetchSummary(d, undefined).catch(() => ({ byDevice: [] }))
              )
            )
          : Promise.resolve([])
      ]);
      keyboardHistoryDays = history?.days || [];
      keyboardTotal = keyboardHistoryDays.reduce(
        (s, row) => s + (Number(row.total) || 0),
        0
      );
      keyCounts = mergeKeyCounts(countRows.map((r) => r.keys || []));
      topKeys = mergeRanked(keyCounts, "keyCode", "keyName", 5);
      combos = mergeRanked(
        comboRows.flatMap((r) => r.combos || []),
        "comboId",
        "comboName",
        4
      );
      if (!deviceId) {
        keyboardShareRows = summaryRows.flatMap((r) => r.byDevice || []);
      }
    }
  }

  if (wantMouse) {
    if (single) {
      mouse = await fetchMouse(from, deviceId).catch(() => null);
      if (!deviceId) mouseShareRows = mouseByDeviceRows(mouse);
    } else {
      const mh = await fetchMouseHistory(from, to, deviceId).catch(() => null);
      mouseHistoryDays = mh?.days || [];
      mouse = aggregateMouseHistory(mouseHistoryDays);
      if (!deviceId) {
        const days = eachDay(from, to);
        const rows = await Promise.all(
          days.map((d) => fetchMouse(d, undefined).catch(() => null))
        );
        mouseShareRows = rows.flatMap((m) => mouseByDeviceRows(m));
      }
    }
  }

  // Range reports: trend only for selected content (keyboard / mouse / both).
  let trendSeries = [];
  if (!single) {
    const needKb = wantKeyboard && keyboardHistoryDays == null;
    const needMs = wantMouse && mouseHistoryDays == null;
    if (needKb || needMs) {
      const [kbHist, msHist] = await Promise.all([
        needKb
          ? fetchHistory(from, to, deviceId).catch(() => ({ days: [] }))
          : Promise.resolve(null),
        needMs
          ? fetchMouseHistory(from, to, deviceId).catch(() => ({ days: [] }))
          : Promise.resolve(null)
      ]);
      if (needKb) keyboardHistoryDays = kbHist?.days || [];
      if (needMs) mouseHistoryDays = msHist?.days || [];
    }
    trendSeries = buildTrendSeries(
      from,
      to,
      wantKeyboard ? keyboardHistoryDays : null,
      wantMouse ? mouseHistoryDays : null
    );
  }

  const deviceShareGroups = deviceId
    ? []
    : buildDeviceShareGroups(
        view,
        keyboardShareRows,
        mouseShareRows,
        devices
      );

  return {
    view,
    from,
    to,
    day: single ? from : `${from}_${to}`,
    dayDisplay: formatRangeLabel(from, to),
    username: cfg.username || "",
    deviceLabel: deviceLabelFrom(devices, cfg.deviceId || ""),
    keyboardTotal,
    mouseTotal: Number(mouse?.clicks?.total) || 0,
    total:
      view === "mouse"
        ? Number(mouse?.clicks?.total) || 0
        : view === "both"
          ? keyboardTotal + (Number(mouse?.clicks?.total) || 0)
          : keyboardTotal,
    topKeys,
    combos,
    keyCounts,
    platform,
    mouse,
    deviceShareGroups,
    trendSeries
  };
}

function buildTrendSeries(from, to, keyboardDays, mouseDays) {
  const kb = new Map(
    (keyboardDays || []).map((d) => [d.day, Number(d.total) || 0])
  );
  const ms = new Map(
    (mouseDays || []).map((d) => [d.day, Number(d.clicks) || 0])
  );
  return eachDay(from, to).map((day) => ({
    day,
    keyboard: kb.get(day) || 0,
    mouse: ms.get(day) || 0
  }));
}

const TREND_PANEL_H = 280;
const TREND_KB_COLOR = "#0071e3";
const TREND_MS_COLOR = "#5ac8fa";

function trendSectionHeight(series) {
  if (!Array.isArray(series) || series.length < 2) return 0;
  return 26 + TREND_PANEL_H + 32;
}

function hexToRgba(hex, alpha) {
  const h = String(hex || "").replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return `rgba(0,113,227,${alpha})`;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * Trend in dashboard TrendChart style.
 * `mode`: "both" | "keyboard" | "mouse"
 */
function drawTrendChart(ctx, x, y, w, series, mode = "both") {
  const showKb = mode === "both" || mode === "keyboard";
  const showMs = mode === "both" || mode === "mouse";
  const h = TREND_PANEL_H;
  fillRoundRect(ctx, x, y, w, h, 14, COLORS.soft);

  const inset = 20;
  const padL = 56;
  const padR = 28;
  const padT = 64;
  const padB = 40;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const baseY = y + padT + plotH;
  const n = series.length;
  const max = Math.max(
    1,
    ...series.map((p) =>
      Math.max(showKb ? p.keyboard || 0 : 0, showMs ? p.mouse || 0 : 0)
    )
  );
  const step = n <= 1 ? 0 : plotW / (n - 1);

  const kbSum = series.reduce((s, p) => s + (p.keyboard || 0), 0);
  const msSum = series.reduce((s, p) => s + (p.mouse || 0), 0);

  // Meta / legend (like chart-meta)
  const metaY = y + 26;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.secondary;
  ctx.font = `500 12px ${FONT}`;
  ctx.fillText("区间合计", x + inset, metaY);

  let mx = x + inset + ctx.measureText("区间合计").width + 18;
  const metaItems = [];
  if (showKb) {
    metaItems.push({ color: TREND_KB_COLOR, label: "按键", sum: kbSum });
  }
  if (showMs) {
    metaItems.push({ color: TREND_MS_COLOR, label: "鼠标", sum: msSum });
  }
  metaItems.forEach((item, i) => {
    if (i) mx += 22;
    ctx.beginPath();
    ctx.fillStyle = item.color;
    ctx.arc(mx + 4, metaY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.secondary;
    ctx.font = `500 12px ${FONT}`;
    ctx.fillText(item.label, mx + 12, metaY);
    mx += 12 + ctx.measureText(item.label).width + 12;
    ctx.fillStyle = COLORS.text;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(formatNumber(item.sum), mx, metaY);
    mx += ctx.measureText(formatNumber(item.sum)).width;
  });

  // Grid + left Y labels (dashboard style)
  const gridCount = 4;
  for (let i = 0; i <= gridCount; i += 1) {
    const t = i / gridCount;
    const gy = y + padT + plotH * (1 - t);
    ctx.strokeStyle = COLORS.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + padL, gy);
    ctx.lineTo(x + w - padR, gy);
    ctx.stroke();

    ctx.fillStyle = COLORS.secondary;
    ctx.font = `500 11px ${FONT}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(formatNumber(Math.round(max * t)), x + padL - 10, gy);
  }

  function coords(key) {
    return series.map((p, i) => ({
      x: x + padL + i * step,
      y: y + padT + plotH - ((Number(p[key]) || 0) / max) * plotH,
      value: Number(p[key]) || 0,
      day: p.day
    }));
  }

  function drawSeries(points, color) {
    if (points.length < 2) return;

    // Area fill under line
    const grad = ctx.createLinearGradient(0, y + padT, 0, baseY);
    grad.addColorStop(0, hexToRgba(color, 0.2));
    grad.addColorStop(1, hexToRgba(color, 0));
    ctx.beginPath();
    points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.lineTo(points[points.length - 1].x, baseY);
    ctx.lineTo(points[0].x, baseY);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Line
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();

    // Dots: last + peak emphasized (dashboard style)
    const last = points[points.length - 1];
    const peak = points.reduce((best, p) => (p.value > best.value ? p : best), points[0]);
    points.forEach((p) => {
      if (p.value <= 0 && p !== last && p !== peak) return;
      const emphasize = p === last || p === peak;
      const r = emphasize ? 4.5 : 3;
      ctx.beginPath();
      ctx.fillStyle = COLORS.surface;
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }

  if (showMs) drawSeries(coords("mouse"), TREND_MS_COLOR);
  if (showKb) drawSeries(coords("keyboard"), TREND_KB_COLOR);

  // X labels
  const labelIndexes = new Set();
  if (n <= 8) {
    series.forEach((_, i) => labelIndexes.add(i));
  } else {
    labelIndexes.add(0);
    labelIndexes.add(n - 1);
    const mid = Math.floor((n - 1) / 2);
    labelIndexes.add(mid);
    labelIndexes.add(Math.floor(mid / 2));
    labelIndexes.add(Math.floor((mid + n - 1) / 2));
  }
  ctx.fillStyle = COLORS.secondary;
  ctx.font = `500 11px ${FONT}`;
  ctx.textBaseline = "alphabetic";
  series.forEach((p, i) => {
    if (!labelIndexes.has(i)) return;
    const label = p.day.length >= 10 ? p.day.slice(5) : p.day;
    const px = x + padL + i * step;
    ctx.textAlign = i === 0 ? "left" : i === n - 1 ? "right" : "center";
    ctx.fillText(label, px, y + h - 14);
  });

  return h;
}

function drawBackground(ctx, width, height) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);
}

/** Corner logo mark only (no tiled full-bleed watermark). */
function drawWatermark(ctx, logo, width, height) {
  if (!logo) return;
  const mark = 88;
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.drawImage(logo, width - PAD - mark, height - PAD - mark - 6, mark, mark);
  ctx.restore();
}

/**
 * Card atmosphere drawn under all report content:
 * soft top-left accent wash + bottom-right slanted "Tappy" wordmark.
 */
function drawCardDecor(ctx, x, y, w, h, radius) {
  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();

  // Top-left accent gradient (matches landing export card wash).
  const grad = ctx.createLinearGradient(x, y, x + w * 0.9, y + h * 0.55);
  grad.addColorStop(0, "rgba(0, 113, 227, 0.09)");
  grad.addColorStop(0.42, "rgba(0, 113, 227, 0.02)");
  grad.addColorStop(1, "rgba(0, 113, 227, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Bottom-right slanted wordmark, behind subsequent text/panels.
  ctx.translate(x + w + 8, y + h + 12);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.fillStyle = "rgba(0, 113, 227, 0.09)";
  ctx.font = `800 168px ${FONT}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText("Tappy", 0, 0);

  ctx.restore();
}

function keyboardLayoutMetrics(width, platform) {
  const rows = getKeyboardRows(platform);
  const pad = 20;
  const gap = 6;
  const maxUnits = Math.max(
    ...rows.map((row) => row.reduce((s, k) => s + (k.width ?? 1), 0)),
    1
  );
  const unit = (width - pad * 2 - gap * (maxUnits - 1)) / maxUnits;
  const keyH = Math.max(30, Math.min(42, unit * 0.9));
  const panelH = pad * 2 + rows.length * keyH + (rows.length - 1) * gap;
  return { rows, pad, gap, unit, keyH, panelH };
}

function keyboardHeatmapHeight(width, platform) {
  return keyboardLayoutMetrics(width, platform).panelH;
}

/**
 * Draw keyboard heatmap. Returns occupied height.
 * If `targetH` is set, panel stretches to that height and keys are vertically centered.
 */
function drawKeyboardHeatmap(ctx, x, y, width, keyCounts, platform, targetH) {
  const { rows, pad, gap, unit, keyH, panelH: naturalH } = keyboardLayoutMetrics(
    width,
    platform
  );
  const panelH = Math.max(naturalH, targetH || 0);
  const keysH = naturalH - pad * 2;
  const offsetY = pad + Math.max(0, (panelH - pad * 2 - keysH) / 2);

  fillRoundRect(ctx, x, y, width, panelH, 18, COLORS.soft);

  const map = new Map(
    (keyCounts || []).map((c) => [c.keyCode, Number(c.count) || 0])
  );
  const max = Math.max(0, ...map.values());

  rows.forEach((row, ri) => {
    const ky = y + offsetY + ri * (keyH + gap);
    const rowUnits = row.reduce((s, k) => s + (k.width ?? 1), 0);
    const rowW = rowUnits * unit + (row.length - 1) * gap;
    let kx = x + pad + Math.max(0, (width - pad * 2 - rowW) / 2);

    row.forEach((key) => {
      const kw = (key.width ?? 1) * unit + ((key.width ?? 1) - 1) * gap;
      const count = map.get(key.code) ?? 0;
      const level = heatLevel(count, max);
      fillRoundRect(ctx, kx, ky, kw, keyH, 8, HEAT[level]);

      const onDark = level >= 3;
      ctx.fillStyle = onDark ? "#ffffff" : COLORS.text;
      const fs = kw < unit * 1.15 ? 11 : 13;
      ctx.font = `600 ${fs}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      let label = String(key.label || "");
      while (label.length > 1 && ctx.measureText(label).width > kw - 8) {
        label = `${label.slice(0, -2)}…`;
      }
      ctx.fillText(label, kx + kw / 2, ky + keyH / 2 + 0.5);
      kx += kw + gap;
    });
  });

  return panelH;
}

/** Draw mouse figure only (no outer panel). */
function drawMouseFigure(ctx, x, y, width, height, mouse) {
  const parts = buildMouseParts(mouse);
  const byKey = Object.fromEntries(parts.map((p) => [p.key, p]));
  const levelOf = (key) => byKey[key]?.level ?? 0;
  const fillOf = (key) => HEAT[levelOf(key)];

  const scale = Math.min(width / 300, height / 380);
  const ox = x + (width - 300 * scale) / 2;
  const oy = y + (height - 380 * scale) / 2;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  ctx.beginPath();
  ctx.moveTo(70, 150);
  ctx.lineTo(230, 150);
  ctx.lineTo(230, 270);
  ctx.bezierCurveTo(230, 330, 195, 360, 150, 360);
  ctx.bezierCurveTo(105, 360, 70, 330, 70, 270);
  ctx.closePath();
  ctx.fillStyle = HEAT[0];
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(70, 150);
  ctx.lineTo(70, 110);
  ctx.bezierCurveTo(70, 52, 100, 20, 136, 20);
  ctx.lineTo(136, 150);
  ctx.closePath();
  ctx.fillStyle = fillOf("left");
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(164, 20);
  ctx.bezierCurveTo(200, 20, 230, 52, 230, 110);
  ctx.lineTo(230, 150);
  ctx.lineTo(164, 150);
  ctx.closePath();
  ctx.fillStyle = fillOf("right");
  ctx.fill();

  [
    { key: "up", rx: 138, ry: 36, rw: 24, rh: 30, rr: 9 },
    { key: "middle", rx: 138, ry: 69, rw: 24, rh: 30, rr: 9 },
    { key: "down", rx: 138, ry: 102, rw: 24, rh: 30, rr: 9 },
    { key: "forward", rx: 48, ry: 172, rw: 28, rh: 38, rr: 10 },
    { key: "back", rx: 48, ry: 214, rw: 28, rh: 44, rr: 10 }
  ].forEach((r) => {
    fillRoundRect(ctx, r.rx, r.ry, r.rw, r.rh, r.rr, fillOf(r.key));
  });

  ctx.beginPath();
  ctx.moveTo(70, 110);
  ctx.bezierCurveTo(70, 50, 105, 20, 150, 20);
  ctx.bezierCurveTo(195, 20, 230, 50, 230, 110);
  ctx.lineTo(230, 270);
  ctx.bezierCurveTo(230, 330, 195, 360, 150, 360);
  ctx.bezierCurveTo(105, 360, 70, 330, 70, 270);
  ctx.closePath();
  ctx.strokeStyle = "rgba(0,0,0,0.10)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}

const MOUSE_BANNER_W = 252;

/** Standalone mouse card height (when not paired with keyboard). */
function mouseBannerHeight() {
  return 280;
}

/**
 * Homepage-style mouse banner — always paints exactly `h` tall (clipped).
 * Left/right click counts sit in the top corners (no labels; total is in hero).
 */
function drawMouseBannerCard(ctx, x, y, w, h, mouse, _label) {
  fillRoundRect(ctx, x, y, w, h, 18, COLORS.soft);
  ctx.save();
  roundRect(ctx, x, y, w, h, 18);
  ctx.clip();

  const padX = 16;
  const padTop = 14;
  const padBot = 10;
  const valueH = h < 230 ? 42 : 46;
  const rowH = h < 230 ? 16 : 18;
  const rowsN = 4;
  const rowsBlock = 6 + rowsN * rowH;

  const clicks = mouse?.clicks || {};
  const scroll = mouse?.scroll || {};
  const leftClicks = Number(clicks.left) || 0;
  const rightClicks = Number(clicks.right) || 0;
  const side =
    (Number(clicks.back) || 0) + (Number(clicks.forward) || 0);
  const meters = Math.round((Number(mouse?.distancePx) || 0) * (0.0254 / 96));

  // —— Top corners: 左键 + count | 右键 + count ——
  const numSize = h < 230 ? 22 : 26;
  const labelY = y + padTop;
  const numY = labelY + 14;

  ctx.textBaseline = "top";
  ctx.fillStyle = COLORS.secondary;
  ctx.font = `500 11px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("左键", x + padX, labelY);
  ctx.fillStyle = COLORS.text;
  ctx.font = `700 ${numSize}px ${FONT}`;
  ctx.fillText(formatNumber(leftClicks), x + padX, numY);

  ctx.fillStyle = COLORS.secondary;
  ctx.font = `500 11px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillText("右键", x + w - padX, labelY);
  ctx.fillStyle = COLORS.text;
  ctx.font = `700 ${numSize}px ${FONT}`;
  ctx.fillText(formatNumber(rightClicks), x + w - padX, numY);

  const cy = y + padTop + valueH;

  // —— Figure: homepage-sized, centered in leftover middle ——
  const figBottom = y + h - padBot - rowsBlock;
  const figAvail = Math.max(0, figBottom - cy);
  const figSize = Math.min(96, Math.max(48, figAvail - 4), w - padX * 2);
  if (figSize >= 48 && figAvail >= 48) {
    const figX = x + (w - figSize) / 2;
    const figY = cy + Math.max(0, (figAvail - figSize) / 2);
    drawMouseFigure(ctx, figX, figY, figSize, figSize, mouse);
  }

  // —— Bottom stats (pinned to card bottom) ——
  const rowsTop = y + h - padBot - rowsBlock;
  ctx.strokeStyle = COLORS.divider;
  ctx.beginPath();
  ctx.moveTo(x + padX, rowsTop);
  ctx.lineTo(x + w - padX, rowsTop);
  ctx.stroke();

  const rows = [
    ["滚轮", `${formatNumber(scroll.total || 0)} 格`],
    ["移动距离", `约 ${meters} 米`],
    ["侧键", `${formatNumber(side)} 次`],
    ["双击", `${formatNumber(clicks.double || 0)} 次`]
  ];
  rows.forEach((row, i) => {
    const ry = rowsTop + 6 + i * rowH + rowH / 2;
    ctx.fillStyle = COLORS.secondary;
    ctx.font = `500 12px ${FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(row[0], x + padX, ry);
    ctx.fillStyle = COLORS.text;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(row[1], x + w - padX, ry);
  });

  ctx.restore();
}

function measureDeviceShareGroupsHeight(groups) {
  if (!groups.length) return 0;
  const after = 18; // gap before hero
  if (groups.length >= 2) {
    // 一行两列：按较高的一列算高度
    return Math.max(...groups.map((g) => measureGroupBlockHeight(g))) + after;
  }
  return measureGroupBlockHeight(groups[0]) + after;
}

function measureReportHeight(opts) {
  const view = opts.view;
  const topKeys = opts.topKeys || [];
  const combos = opts.combos || [];
  const deviceShareGroups = opts.deviceShareGroups || [];
  const mouse = opts.mouse;
  const keyCounts = opts.keyCounts || [];
  const trendSeries = opts.trendSeries || [];
  const platform = opts.platform || "macos";
  const wantKeyboard = view === "keyboard" || view === "both";
  const wantMouse = view === "mouse" || view === "both";
  const S = 32;
  const innerW = W - PAD * 2 - CARD_INSET * 2;

  let h = 40;
  h += 36 + 22; // brand
  h += 1 + 28; // rule + gap above date
  h += 24 + 18; // date
  h += measureDeviceShareGroupsHeight(deviceShareGroups);
  h += 88 + S; // hero

  if (wantKeyboard && keyCounts.length && wantMouse && mouse) {
    const gap = 16;
    const kbW = innerW - MOUSE_BANNER_W - gap;
    // Paired row height follows the keyboard panel.
    h += 26 + keyboardHeatmapHeight(kbW, platform) + S;
  } else if (wantKeyboard && keyCounts.length) {
    h += 26 + keyboardHeatmapHeight(innerW, platform) + S;
  } else if (wantMouse && mouse) {
    h += 26 + mouseBannerHeight() + S;
  }
  if (wantKeyboard && (topKeys.length || combos.length)) {
    const rows = Math.max(topKeys.length, combos.length, 1);
    h += 26 + 36 + 12 + rows * 40 + 8 + S;
  }

  h += trendSectionHeight(trendSeries);

  h += 1 + 18 + 16; // footer
  h += 36;
  return PAD * 2 + h;
}

export async function renderReportBlob(opts) {
  const view =
    opts.view === "mouse" || opts.view === "both" ? opts.view : "keyboard";
  const wantKeyboard = view === "keyboard" || view === "both";
  const wantMouse = view === "mouse" || view === "both";
  const topKeys = Array.isArray(opts.topKeys) ? opts.topKeys.slice(0, 5) : [];
  const combos = Array.isArray(opts.combos) ? opts.combos.slice(0, 4) : [];
  const keyCounts = Array.isArray(opts.keyCounts) ? opts.keyCounts : [];
  const deviceShareGroups = Array.isArray(opts.deviceShareGroups)
    ? opts.deviceShareGroups
    : [];
  const trendSeries = Array.isArray(opts.trendSeries) ? opts.trendSeries : [];
  const mouse = opts.mouse || null;
  const platform = opts.platform || "macos";
  const S = 32; // section gap

  let logo = null;
  try {
    logo = await loadImage("/logo-192.png");
  } catch {
    try {
      logo = await loadImage("/logo.png");
    } catch {
      logo = null;
    }
  }

  const height = measureReportHeight({
    view,
    topKeys,
    combos,
    deviceShareGroups,
    mouse,
    keyCounts,
    trendSeries,
    platform
  });

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * EXPORT_SCALE);
  canvas.height = Math.round(height * EXPORT_SCALE);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(EXPORT_SCALE, 0, 0, EXPORT_SCALE, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.textBaseline = "alphabetic";

  drawBackground(ctx, W, height);

  const cardX = PAD;
  const cardY = PAD;
  const cardW = W - PAD * 2;
  const cardH = height - PAD * 2;
  const cardRadius = PAD > 0 ? 24 : 0;

  if (PAD > 0) {
    // Corner mark lives in the outer margin, under the floating card.
    drawWatermark(ctx, logo, W, height);
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.08)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 6;
    fillRoundRect(ctx, cardX, cardY, cardW, cardH, cardRadius, COLORS.surface);
    ctx.restore();
  } else {
    fillRoundRect(ctx, cardX, cardY, cardW, cardH, cardRadius, COLORS.surface);
  }
  // Atmosphere under content (gradient + slanted wordmark).
  drawCardDecor(ctx, cardX, cardY, cardW, cardH, cardRadius);

  let y = cardY + 40;
  const left = cardX + CARD_INSET;
  const right = cardX + cardW - CARD_INSET;
  const innerW = right - left;

  // —— Header ——
  const logoSize = 36;
  if (logo) ctx.drawImage(logo, left, y, logoSize, logoSize);
  ctx.fillStyle = COLORS.text;
  ctx.font = `700 28px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Tappy", left + (logo ? logoSize + 10 : 0), y + logoSize / 2);

  const headerName = String(opts.username || "").trim();
  const deviceLabel = String(opts.deviceLabel || "").trim() || "全部设备";
  const subtitle = `${reportTitle(view)} · ${deviceLabel}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  if (headerName) {
    ctx.fillStyle = COLORS.accent;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(headerName, right, y + logoSize / 2 - 9);
    ctx.fillStyle = COLORS.secondary;
    ctx.font = `500 13px ${FONT}`;
    ctx.fillText(subtitle, right, y + logoSize / 2 + 10);
  } else {
    ctx.fillStyle = COLORS.accent;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(subtitle, right, y + logoSize / 2);
  }
  y += logoSize + 22;

  ctx.strokeStyle = COLORS.divider;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.stroke();
  // Clear gap below the rule before the date (top baseline = predictable spacing)
  y += 28;

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = COLORS.text;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText(opts.dayDisplay || opts.day, left, y);
  y += 24 + 18;

  // —— Device share: dashboard rows; 按键 | 鼠标 side-by-side when both ——
  ctx.textBaseline = "alphabetic";
  const heroGap = 12; // match device columns to hero tiles
  const afterShareGap = 18;
  if (deviceShareGroups.length) {
    const rowH = 40;

    function drawShareGroup(group, gx, gw) {
      let gy = y;
      if (group.title) {
        ctx.fillStyle = COLORS.secondary;
        ctx.font = `600 13px ${FONT}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillText(group.title, gx, gy + 11);
        gy += 20;
      }
      group.items.forEach((row) => {
        drawDeviceShareRow(ctx, gx, gy, gw, row);
        gy += rowH;
      });
      return gy;
    }

    if (deviceShareGroups.length >= 2) {
      const colW = (innerW - heroGap) / 2;
      let bottom = y;
      deviceShareGroups.forEach((group, gi) => {
        const gx = left + gi * (colW + heroGap);
        bottom = Math.max(bottom, drawShareGroup(group, gx, colW));
      });
      y = bottom + afterShareGap;
    } else {
      y = drawShareGroup(deviceShareGroups[0], left, innerW) + afterShareGap;
    }
  }

  // —— Hero ——
  // Restore alphabetic baseline so card text offsets stay inside the tile.
  ctx.textBaseline = "alphabetic";
  const heroH = 88;
  if (view === "both") {
    const half = (innerW - heroGap) / 2;
    [
      ["按键次数", formatNumber(opts.keyboardTotal ?? 0)],
      ["鼠标点击", formatNumber(opts.mouseTotal ?? 0)]
    ].forEach((tile, i) => {
      const x = left + i * (half + heroGap);
      fillRoundRect(ctx, x, y, half, heroH, 14, COLORS.soft);
      ctx.fillStyle = COLORS.secondary;
      ctx.font = `500 13px ${FONT}`;
      ctx.textAlign = "left";
      ctx.fillText(tile[0], x + 20, y + 26);
      ctx.fillStyle = COLORS.text;
      ctx.font = `700 32px ${FONT}`;
      ctx.fillText(tile[1], x + 20, y + 66);
    });
  } else {
    fillRoundRect(ctx, left, y, innerW, heroH, 14, COLORS.soft);
    ctx.fillStyle = COLORS.secondary;
    ctx.font = `500 13px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText(
      view === "mouse" ? "鼠标点击" : "按键次数",
      left + 22,
      y + 26
    );
    ctx.fillStyle = COLORS.text;
    ctx.font = `700 36px ${FONT}`;
    ctx.fillText(formatNumber(opts.total), left + 22, y + 66);
  }
  y += heroH + S;

  function sectionTitle(title) {
    ctx.fillStyle = COLORS.text;
    ctx.font = `700 18px ${FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(title, left, y);
    y += 26;
  }

  /** Two equal-height rank columns inside one panel. */
  function drawTwinLists(leftItems, leftKey, leftTitle, rightItems, rightKey, rightTitle) {
    sectionTitle("按键排行");
    const gap = 0;
    const colGap = 24;
    const mid = left + innerW / 2;
    const colW = (innerW - colGap) / 2;
    const rowH = 40;
    const rows = Math.max(leftItems.length, rightItems.length, 1);
    const headH = 36;
    const panelH = headH + 12 + rows * rowH + 8;

    fillRoundRect(ctx, left, y, innerW, panelH, 14, COLORS.soft);

    function drawCol(items, nameKey, title, colX) {
      ctx.fillStyle = COLORS.secondary;
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(title, colX + 16, y + 24);

      if (!items.length) {
        ctx.fillStyle = COLORS.muted;
        ctx.font = `500 14px ${FONT}`;
        ctx.fillText("暂无数据", colX + 16, y + headH + 28);
        return;
      }

      items.forEach((item, i) => {
        const cy = y + headH + 8 + i * rowH + rowH / 2;
        const rank = i + 1;
        ctx.fillStyle = rank <= 3 ? COLORS.accent : COLORS.secondary;
        ctx.font = `700 13px ${FONT}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(String(rank), colX + 16, cy);

        const countText = formatNumber(item.count);
        ctx.font = `600 14px ${FONT}`;
        const countW = ctx.measureText(countText).width;

        const nameX = colX + 36;
        const nameMax = colW - 36 - 16 - countW - 12;
        ctx.fillStyle = COLORS.text;
        ctx.font = `600 15px ${FONT}`;
        let label = String(item[nameKey] || "—");
        while (label.length > 1 && ctx.measureText(label).width > nameMax) {
          label = `${label.slice(0, -2)}…`;
        }
        ctx.fillText(label, nameX, cy);

        ctx.fillStyle = COLORS.secondary;
        ctx.textAlign = "right";
        ctx.fillText(countText, colX + colW - 16, cy);

        if (i < items.length - 1) {
          ctx.strokeStyle = COLORS.divider;
          ctx.beginPath();
          ctx.moveTo(colX + 16, cy + rowH / 2);
          ctx.lineTo(colX + colW - 16, cy + rowH / 2);
          ctx.stroke();
        }
      });
    }

    drawCol(leftItems, leftKey, leftTitle, left);
    // vertical divider
    ctx.strokeStyle = COLORS.divider;
    ctx.beginPath();
    ctx.moveTo(mid, y + 14);
    ctx.lineTo(mid, y + panelH - 14);
    ctx.stroke();
    drawCol(rightItems, rightKey, rightTitle, mid + colGap / 2);

    y += panelH + S;
    void gap;
  }

  // Heatmaps: keyboard + mouse banner on one row when both
  const showKbHeat = wantKeyboard && keyCounts.length;
  const showMouseCard = wantMouse && mouse;
  if (showKbHeat && showMouseCard) {
    sectionTitle("热力图");
    const gap = 16;
    const mouseW = MOUSE_BANNER_W;
    const kbW = innerW - mouseW - gap;
    const rowH = keyboardHeatmapHeight(kbW, platform);

    drawKeyboardHeatmap(ctx, left, y, kbW, keyCounts, platform);

    drawMouseBannerCard(
      ctx,
      left + kbW + gap,
      y,
      mouseW,
      rowH,
      mouse,
      "鼠标 · 左右键"
    );

    y += rowH + S;
  } else if (showKbHeat) {
    sectionTitle("键盘热力图");
    y += drawKeyboardHeatmap(ctx, left, y, innerW, keyCounts, platform);
    y += S;
  } else if (showMouseCard) {
    sectionTitle("鼠标热力图");
    const mouseH = mouseBannerHeight();
    const mouseW = Math.min(MOUSE_BANNER_W + 40, innerW);
    drawMouseBannerCard(
      ctx,
      left,
      y,
      mouseW,
      mouseH,
      mouse,
      "鼠标 · 左右键"
    );
    y += mouseH + S;
  }

  // Twin lists
  if (wantKeyboard && (topKeys.length || combos.length)) {
    drawTwinLists(
      topKeys,
      "keyName",
      "常用按键",
      combos,
      "comboName",
      "组合键"
    );
  }

  // Range trend — only selected content lines
  if (trendSeries.length >= 2) {
    sectionTitle("趋势");
    y += drawTrendChart(ctx, left, y, innerW, trendSeries, view);
    y += S;
  }

  // Footer
  ctx.strokeStyle = COLORS.divider;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.stroke();
  y += 18;

  ctx.fillStyle = COLORS.secondary;
  ctx.font = `500 13px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("由 Tappy 生成", left, y);
  ctx.textAlign = "right";
  ctx.fillStyle = COLORS.muted;
  ctx.fillText(
    opts.from && opts.to && opts.from !== opts.to
      ? `${opts.from} ~ ${opts.to}`
      : opts.from || opts.day || "",
    right,
    y
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error("导出失败"));
      else resolve(blob);
    }, "image/png");
  });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * @param {object} cfg
 * @param {(info: { progress: number, label?: string }) => void} [onProgress]
 */
export async function exportConfiguredReport(cfg, onProgress) {
  const report = (progress, label) => {
    try {
      onProgress?.({ progress, label });
    } catch {
      /* ignore UI callback errors */
    }
  };

  report(6, "准备数据…");
  const payload = await buildReportPayload(cfg);
  report(52, "绘制报告…");
  const blob = await renderReportBlob(payload);
  report(88, "生成图片…");
  const view =
    payload.view === "mouse"
      ? "mouse"
      : payload.view === "both"
        ? "both"
        : "keyboard";
  const range =
    payload.from === payload.to
      ? payload.from
      : `${payload.from}_${payload.to}`;
  downloadBlob(blob, `tappy-${view}-${range}.png`);
  report(100, "完成");
  return blob;
}
