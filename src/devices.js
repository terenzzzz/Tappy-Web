const PLATFORM_LABELS = { macos: "macOS", windows: "Windows", linux: "Linux" };

export function platformLabel(platform) {
  const raw = String(platform || "").trim();
  if (!raw) return "";
  return PLATFORM_LABELS[raw.toLowerCase()] || raw;
}

/** Primary name for a device row (never falls back to the platform). */
export function deviceTitle(device) {
  if (!device) return "设备";
  const name = (device.deviceName || "").trim();
  if (name) return name;
  if (device.deviceId === "default") return "未知设备";
  return device.deviceId.length > 12
    ? `${device.deviceId.slice(0, 10)}…`
    : device.deviceId;
}

/** "刚刚活跃" / "5 分钟前活跃" / "3 小时前活跃" / "2 天前活跃" / "12月1日活跃" */
export function formatLastSeen(iso, now = Date.now()) {
  const t = Date.parse(iso || "");
  if (!Number.isFinite(t)) return "";
  const diff = Math.max(0, now - t);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "刚刚活跃";
  if (min < 60) return `${min} 分钟前活跃`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour} 小时前活跃`;
  const day = Math.floor(hour / 24);
  if (day < 7) return `${day} 天前活跃`;
  const d = new Date(t);
  return `${d.getMonth() + 1}月${d.getDate()}日活跃`;
}

/** Seen within the last 5 minutes. */
export function isDeviceOnline(iso, now = Date.now()) {
  const t = Date.parse(iso || "");
  return Number.isFinite(t) && now - t < 5 * 60 * 1000;
}
