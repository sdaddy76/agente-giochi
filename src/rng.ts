import type { RNG } from './types.js';

/** Generatore ripetibile (mulberry32): stesso seme, stessa partita. */
export function seeded(seed: number): RNG {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Mescola sul posto (Fisher–Yates) e restituisce la stessa lista. */
export function shuffle<T>(list: T[], rng: RNG): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
export function pick<T>(list: readonly T[], rng: RNG): T {
  if (!list.length) throw new Error('Lista vuota');
  return list[Math.floor(rng() * list.length)];
}
