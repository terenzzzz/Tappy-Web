function heatLevel(count, max) {
  if (count <= 0 || max <= 0) return 0;
  const ratio = count / max;
  if (ratio < 0.15) return 1;
  if (ratio < 0.35) return 2;
  if (ratio < 0.65) return 3;
  return 4;
}

const num = (v) => Number(v) || 0;

/**
 * Turn a GET /mouse response into the parts of the mouse figure, each with a heat level.
 * Clicks and wheel notches live on very different scales, so each group gets its own max.
 */
export function buildMouseParts(data) {
  const c = data?.clicks ?? {};
  const s = data?.scroll ?? {};
  const clickParts = [
    { key: "left", label: "左键", count: num(c.left) },
    { key: "right", label: "右键", count: num(c.right) },
    { key: "middle", label: "中键（滚轮按下）", count: num(c.middle) },
    { key: "forward", label: "侧键 · 前进", count: num(c.forward) },
    { key: "back", label: "侧键 · 后退", count: num(c.back) },
    { key: "other", label: "其他按键", count: num(c.other) }
  ];
  const scrollParts = [
    { key: "up", label: "滚轮 · 向上", count: num(s.up) },
    { key: "down", label: "滚轮 · 向下", count: num(s.down) }
  ];
  const clickMax = Math.max(0, ...clickParts.map((p) => p.count));
  const scrollMax = Math.max(0, ...scrollParts.map((p) => p.count));
  return [
    ...clickParts.map((p) => ({ ...p, level: heatLevel(p.count, clickMax) })),
    ...scrollParts.map((p) => ({ ...p, level: heatLevel(p.count, scrollMax) }))
  ];
}
