// Arena geometry for RICOCHET RIOT: the playfield walls and the two
// diagonal mirrors that give the game its signature bounce.
//
// The arena is a fixed 960x600 rectangle with a 44px HUD-safe margin at
// the top. Shots reflect off walls and off both faces of each mirror;
// enemies pass straight through mirrors (only shots bounce). Reflection
// is pure geometry: a circle against a segment, with the velocity
// mirrored across the segment normal.

export const ARENA = {
  width: 960,
  height: 600,
  /** Top margin kept clear of the HUD. */
  top: 52,
  left: 14,
  right: 946,
  bottom: 586,
};

/** The two mirrors, as segments: [x1, y1, x2, y2]. */
export const MIRRORS = [
  { x1: 300, y1: 200, x2: 420, y2: 320 },
  { x1: 660, y1: 200, x2: 540, y2: 320 },
];

/** Reflect velocity (vx, vy) across a wall normal. Returns new velocity. */
export function reflectWall(vx, vy, nx, ny) {
  const dot = vx * nx + vy * ny;
  return [vx - 2 * dot * nx, vy - 2 * dot * ny];
}

/**
 * Circle-vs-segment test. Returns the reflection normal when a circle at
 * (x, y) with radius r touches the segment, else null. The normal points
 * from the segment toward the circle.
 */
export function mirrorHit(x, y, r, seg) {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const len2 = dx * dx + dy * dy;
  let t = ((x - seg.x1) * dx + (y - seg.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = seg.x1 + t * dx;
  const cy = seg.y1 + t * dy;
  const ox = x - cx;
  const oy = y - cy;
  const dist2 = ox * ox + oy * oy;
  if (dist2 > r * r || dist2 === 0) return null;
  const dist = Math.sqrt(dist2);
  return { nx: ox / dist, ny: oy / dist, cx, cy };
}

/** Push a circle out of a wall it overlaps and return the wall normal hit, else null. */
export function wallHit(x, y, r) {
  if (x - r < ARENA.left) return { nx: 1, ny: 0 };
  if (x + r > ARENA.right) return { nx: -1, ny: 0 };
  if (y - r < ARENA.top) return { nx: 0, ny: 1 };
  if (y + r > ARENA.bottom) return { nx: 0, ny: -1 };
  return null;
}

/** Clamp a point inside the arena (used for the player and enemies). */
export function clampInside(x, y, r) {
  return {
    x: Math.max(ARENA.left + r, Math.min(ARENA.right - r, x)),
    y: Math.max(ARENA.top + r, Math.min(ARENA.bottom - r, y)),
  };
}
