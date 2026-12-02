// A small seeded random number generator (mulberry32): the same seed gives the
// same sequence, which is what makes the game deterministic. Every random choice
// in the game — AI decisions, ladder order, particles, stage picks — comes from
// one of these, never from Math.random.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one item from an array with a seeded random function. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** Fisher-Yates shuffle that only uses the seeded random function. */
export function shuffle(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** A value in [min, max) from a seeded random function. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}
