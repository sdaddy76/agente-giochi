// Ricerca Monte Carlo con informazioni nascoste. Due strategie:
// - 'dimezzamento': prova ogni mossa con partite simulate e scarta via via la metà peggiore
//   (sequential halving). Robusta, ottima con molte mosse e budget piccoli.
// - 'ismcts': albero di ricerca su più mosse in avanti (Single-Observer ISMCTS), rimescolando
//   le informazioni nascoste a ogni iterazione. Più forte quando conta pianificare più passi.
import type { Agent, Game, RNG } from './types.js';
import { pick } from './rng.js';

export type Strategy = 'dimezzamento' | 'ismcts';
export interface SearchOptions {
  /** Partite simulate per decisione. */
  budget?: number;
  strategy?: Strategy;
  /** Costante di esplorazione UCB (solo 'ismcts'). */
  exploration?: number;
  /** Limite di mosse per le simulazioni casuali, per i giochi senza `rollout`. */
  maxPlayoutSteps?: number;
}
export interface Decision<M> { move: M; value: number; visits: number; alternatives: number; ranking: { move: M; value: number; visits: number }[] }

/** Livelli di difficoltà pronti all'uso. */
export const LEVELS = {
  facile: { budget: 12, strategy: 'dimezzamento' },
  medio: { budget: 60, strategy: 'dimezzamento' },
  difficile: { budget: 200, strategy: 'dimezzamento' },
  esperto: { budget: 400, strategy: 'ismcts' },
} as const satisfies Record<string, SearchOptions>;
export type Level = keyof typeof LEVELS;

const keyOf = <S, M, P>(game: Game<S, M, P>, m: M) => game.moveKey ? game.moveKey(m) : JSON.stringify(m);
export const advance = <S, M, P>(game: Game<S, M, P>, s: S, rng: RNG): S => game.autoAdvance ? game.autoAdvance(s, rng) : s;
const view = <S, M, P>(game: Game<S, M, P>, s: S, me: P, rng: RNG): S => game.determinize ? game.determinize(s, me, rng) : s;

/** Completa la partita: con il `rollout` del gioco se c'è, altrimenti con mosse casuali. */
export function playout<S, M, P>(game: Game<S, M, P>, start: S, me: P, rng: RNG, maxSteps = 5000): S {
  if (game.rollout) return game.rollout(start, me, rng);
  let s = advance(game, start, rng);
  for (let step = 0; step < maxSteps && !game.isOver(s); step++) {
    const moves = game.legalMoves(s, rng);
    if (!moves.length) break;
    s = advance(game, game.apply(s, pick(moves, rng), rng), rng);
  }
  return s;
}

function halving<S, M, P>(game: Game<S, M, P>, state: S, me: P, moves: M[], o: Required<SearchOptions>, rng: RNG): Decision<M> {
  const stats = moves.map(move => ({ move, key: keyOf(game, move), total: 0, visits: 0 }));
  let alive = stats.map((_, i) => i);
  const rounds = Math.max(1, Math.ceil(Math.log2(stats.length)));
  const mean = (i: number) => stats[i].total / Math.max(1, stats[i].visits);
  for (let round = 0; round < rounds && alive.length > 1; round++) {
    const each = Math.max(1, Math.floor(o.budget / rounds / alive.length));
    for (const i of alive) for (let k = 0; k < each; k++) {
      const d = view(game, state, me, rng);
      // La mossa riguarda ciò che `me` conosce, quindi vale anche nello stato rimescolato;
      // se il gioco la rifiuta (caso raro), quella simulazione conta come persa.
      stats[i].visits++;
      let next: S;
      try { next = game.apply(d, stats[i].move, rng); } catch { continue; }
      const end = playout(game, advance(game, next, rng), me, rng, o.maxPlayoutSteps);
      stats[i].total += game.reward(end, me);
    }
    alive.sort((a, b) => mean(b) - mean(a));
    alive = alive.slice(0, Math.ceil(alive.length / 2));
  }
  const ranking = [...stats].sort((a, b) => b.total / Math.max(1, b.visits) - a.total / Math.max(1, a.visits))
    .map(s => ({ move: s.move, value: s.total / Math.max(1, s.visits), visits: s.visits }));
  const best = stats[alive[0]];
  return { move: best.move, value: best.total / Math.max(1, best.visits), visits: best.visits, alternatives: stats.length, ranking };
}

interface Node<M, P> { move?: M; key: string; player?: P; parent?: Node<M, P>; children: Map<string, Node<M, P>>; visits: number; total: number; available: number }

function ismcts<S, M, P>(game: Game<S, M, P>, state: S, me: P, o: Required<SearchOptions>, rng: RNG): Decision<M> {
  const root: Node<M, P> = { key: 'radice', children: new Map(), visits: 0, total: 0, available: 0 };
  for (let it = 0; it < o.budget; it++) {
    let s = view(game, state, me, rng), node = root;
    // Selezione ed espansione: solo le mosse esistenti in questo mondo rimescolato.
    for (;;) {
      s = advance(game, s, rng);
      if (game.isOver(s)) break;
      const player = game.currentPlayer(s);
      if (player === null) break;
      const moves = game.legalMoves(s, rng);
      if (!moves.length) break;
      const keyed = moves.map(m => ({ m, k: keyOf(game, m) }));
      for (const { k } of keyed) { const child = node.children.get(k); if (child) child.available++; }
      const fresh = keyed.filter(({ k }) => !node.children.has(k));
      if (fresh.length) {
        const { m, k } = pick(fresh, rng);
        const child: Node<M, P> = { move: m, key: k, player, parent: node, children: new Map(), visits: 0, total: 0, available: 1 };
        node.children.set(k, child); node = child; s = game.apply(s, m, rng);
        break;
      }
      let best: Node<M, P> | null = null, bestScore = -Infinity, bestMove: M | null = null;
      for (const { m, k } of keyed) {
        const c = node.children.get(k)!;
        const score = c.total / c.visits + o.exploration * Math.sqrt(Math.log(Math.max(1, c.available)) / c.visits);
        if (score > bestScore) { bestScore = score; best = c; bestMove = m; }
      }
      node = best!; s = game.apply(s, bestMove as M, rng);
    }
    const end = playout(game, s, me, rng, o.maxPlayoutSteps);
    // Ogni nodo accumula l'esito per il giocatore che ha scelto quella mossa.
    for (let n: Node<M, P> | undefined = node; n && n !== root; n = n.parent) { n.visits++; n.total += game.reward(end, n.player as P); }
    root.visits++;
  }
  const ranking = [...root.children.values()].sort((a, b) => b.visits - a.visits)
    .map(c => ({ move: c.move as M, value: c.total / Math.max(1, c.visits), visits: c.visits }));
  if (!ranking.length) throw new Error('Nessuna mossa esplorata');
  return { ...ranking[0], alternatives: root.children.size, ranking };
}

/** Sceglie la mossa migliore per il giocatore di turno. */
export function decide<S, M, P>(game: Game<S, M, P>, state: S, rng: RNG, options: SearchOptions = {}): Decision<M> {
  const o: Required<SearchOptions> = { budget: 60, strategy: 'dimezzamento', exploration: 0.7, maxPlayoutSteps: 5000, ...options };
  const me = game.currentPlayer(state);
  if (me === null) throw new Error(`${game.name}: nessun giocatore di turno`);
  const moves = game.legalMoves(state, rng);
  if (!moves.length) throw new Error(`${game.name}: nessuna mossa legale`);
  if (moves.length === 1) return { move: moves[0], value: 0, visits: 0, alternatives: 1, ranking: [{ move: moves[0], value: 0, visits: 0 }] };
  return o.strategy === 'ismcts' ? ismcts(game, state, me, o, rng) : halving(game, state, me, moves, o, rng);
}

/** Agente pronto all'uso: un livello ('facile'…'esperto') oppure opzioni su misura. */
export function searchAgent<S, M, P>(game: Game<S, M, P>, level: Level | SearchOptions = 'medio'): Agent<S, M, P> {
  const options = typeof level === 'string' ? LEVELS[level] : level;
  return { name: typeof level === 'string' ? `Agente ${level}` : `Agente (${options.budget ?? 60})`, choose: (s, _p, rng) => decide(game, s, rng, options).move };
}
/** Giocatore casuale: utile come termine di paragone minimo. */
export function randomAgent<S, M, P>(game: Game<S, M, P>): Agent<S, M, P> {
  return { name: 'Casuale', choose: (s, _p, rng) => pick(game.legalMoves(s, rng), rng) };
}
