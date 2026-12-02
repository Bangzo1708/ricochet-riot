// Seeded randomness for RICOCHET RIOT.
//
// Every random draw in the game comes from one mulberry32 stream created per
// run, so a run with the same seed and the same inputs replays the same
// spawns, drops and enemy choices. Nothing in the game reads Math.random().
// The seed comes from the URL (?seed=N) or the fixed default below.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeHelpers(rng) {
  return {
    /** The raw stream, for shuffles and other direct draws. */
    rng,
    /** Float in [min, max). */
    range(min, max) {
      return min + rng() * (max - min);
    },
    /** Integer in [min, max] inclusive. */
    int(min, max) {
      return Math.floor(min + rng() * (max - min + 1));
    },
    /** One element of arr, uniformly. */
    pick(arr) {
      return arr[Math.floor(rng() * arr.length)];
    },
    /** True with probability p (0..1). */
    chance(p) {
      return rng() < p;
    },
  };
}

/** Default seed: the same for every fresh run unless ?seed= says otherwise. */
export const DEFAULT_SEED = 20261202;
