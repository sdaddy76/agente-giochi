import type { RNG } from './types.js';
/** Generatore ripetibile (mulberry32): stesso seme, stessa partita. */
export declare function seeded(seed: number): RNG;
/** Mescola sul posto (Fisher–Yates) e restituisce la stessa lista. */
export declare function shuffle<T>(list: T[], rng: RNG): T[];
export declare function pick<T>(list: readonly T[], rng: RNG): T;
