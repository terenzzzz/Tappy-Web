/** macOS virtual key codes aligned with Carbon HIToolbox. */
const BASE_ROWS = [
  [
    { code: 50, label: "`" },
    { code: 18, label: "1" },
    { code: 19, label: "2" },
    { code: 20, label: "3" },
    { code: 21, label: "4" },
    { code: 23, label: "5" },
    { code: 22, label: "6" },
    { code: 26, label: "7" },
    { code: 28, label: "8" },
    { code: 25, label: "9" },
    { code: 29, label: "0" },
    { code: 27, label: "-" },
    { code: 24, label: "=" },
    { code: 51, label: "Delete", width: 1.5 }
  ],
  [
    { code: 48, label: "Tab", width: 1.5 },
    { code: 12, label: "Q" },
    { code: 13, label: "W" },
    { code: 14, label: "E" },
    { code: 15, label: "R" },
    { code: 17, label: "T" },
    { code: 16, label: "Y" },
    { code: 32, label: "U" },
    { code: 34, label: "I" },
    { code: 31, label: "O" },
    { code: 35, label: "P" },
    { code: 33, label: "[" },
    { code: 30, label: "]" },
    { code: 42, label: "\\", width: 1.5 }
  ],
  [
    { code: 57, label: "Caps", width: 1.75 },
    { code: 0, label: "A" },
    { code: 1, label: "S" },
    { code: 2, label: "D" },
    { code: 3, label: "F" },
    { code: 5, label: "G" },
    { code: 4, label: "H" },
    { code: 38, label: "J" },
    { code: 40, label: "K" },
    { code: 37, label: "L" },
    { code: 41, label: ";" },
    { code: 39, label: "'" },
    { code: 36, label: "Return", width: 1.75 }
  ],
  [
    { code: 56, label: "Shift", width: 2.25 },
    { code: 6, label: "Z" },
    { code: 7, label: "X" },
    { code: 8, label: "C" },
    { code: 9, label: "V" },
    { code: 11, label: "B" },
    { code: 45, label: "N" },
    { code: 46, label: "M" },
    { code: 43, label: "," },
    { code: 47, label: "." },
    { code: 44, label: "/" },
    { code: 60, label: "Shift", width: 2.25 }
  ],
  [
    { code: 59, label: "Ctrl", width: 1.25 },
    { code: 58, label: "Opt", width: 1.25 },
    { code: 55, label: "Cmd", width: 1.25 },
    { code: 49, label: "Space", width: 5.5 },
    { code: 54, label: "Cmd", width: 1.25 },
    { code: 61, label: "Opt", width: 1.25 },
    { code: 123, label: "←" },
    { code: 125, label: "↓" },
    { code: 124, label: "→" }
  ]
];

const WIN_BOTTOM_ROW = [
  { code: 59, label: "Ctrl", width: 1.25 },
  { code: 55, label: "Win", width: 1.25 },
  { code: 58, label: "Alt", width: 1.25 },
  { code: 49, label: "Space", width: 4 },
  { code: 61, label: "Alt", width: 1.25 },
  { code: 54, label: "Win", width: 1.25 },
  { code: 62, label: "Ctrl", width: 1.25 },
  { code: 123, label: "←" },
  { code: 125, label: "↓" },
  { code: 124, label: "→" }
];

const RELABEL_NON_MAC = { Delete: "Back", Return: "Enter" };

/** Normalise a platform string to "macos" | "windows" | "linux" | "". */
export function normalizePlatform(raw) {
  const p = String(raw || "").toLowerCase();
  if (!p) return "";
  if (p.includes("mac") || p.includes("darwin") || p.includes("ios")) return "macos";
  if (p.includes("win")) return "windows";
  if (p.includes("linux") || p.includes("ubuntu") || p.includes("x11")) return "linux";
  return "";
}

/** Platform of the browser the dashboard is open in. */
export function detectBrowserPlatform() {
  if (typeof navigator === "undefined") return "";
  const nav = navigator;
  return normalizePlatform(nav.userAgentData?.platform || nav.platform || nav.userAgent);
}

/** Build keyboard rows for a platform (defaults to macOS layout). */
export function getKeyboardRows(platform) {
  const p = normalizePlatform(platform) || "macos";
  if (p === "macos") return BASE_ROWS;
  const winLabel = p === "linux" ? "Super" : "Win";
  const rows = BASE_ROWS.slice(0, -1).map((row) =>
    row.map((key) =>
      RELABEL_NON_MAC[key.label] ? { ...key, label: RELABEL_NON_MAC[key.label] } : key
    )
  );
  rows.push(WIN_BOTTOM_ROW.map((k) => (k.label === "Win" ? { ...k, label: winLabel } : k)));
  return rows;
}
