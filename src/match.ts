import type { Agent, Game, RNG } from './types.js';
import { advance } from './search.js';
import { seeded } from './rng.js';

export interface MatchResult<S, P> { state: S; decisions: number; rewards: Map<P, number>; winners: P[]; ms: number }

/**
 * Gioca una partita. `seats` dice chi guida ogni giocatore; i giocatori senza agente devono essere
 * automatici per il gioco (BOT gestiti da `autoAdvance`).
 */
export function playMatch<S, M, P>(game: Game<S, M, P>, start: S, seats: (player: P) => Agent<S, M, P> | undefined, rng: RNG, maxDecisions = 10000): MatchResult<S, P> {
  const t0 = Date.now();
  let s = advance(game, start, rng), decisions = 0;
  while (!game.isOver(s)) {
    if (decisions++ >= maxDecisions) throw new Error(`${game.name}: partita oltre ${maxDecisions} decisioni`);
    const player = game.currentPlayer(s);
    if (player === null) break;
    const agent = seats(player);
    if (!agent) throw new Error(`${game.name}: nessuno guida ${String(player)}`);
    s = advance(game, game.apply(s, agent.choose(s, player, rng), rng), rng);
  }
  const rewards = new Map(game.players(s).map(p => [p, game.reward(s, p)] as const));
  const top = Math.max(...rewards.values());
  return { state: s, decisions, rewards, winners: [...rewards].filter(([, r]) => r === top && r > 0).map(([p]) => p), ms: Date.now() - t0 };
}

export interface TournamentOptions<S, M, P> {
  game: Game<S, M, P>;
  /** Nuova partita dal seme indicato (stessi semi = stesse partite di partenza, confronti onesti). */
  newGame: (seed: number, rng: RNG) => S;
  /** Configurazioni da confrontare: per ognuna, chi guida ciascun giocatore. */
  setups: { name: string; seats: (player: P) => Agent<S, M, P> | undefined; /** Giocatore di cui misurare le vittorie (facoltativo). */ focus?: P }[];
  games: number;
  firstSeed?: number;
  onGame?: (setup: string, index: number, result: MatchResult<S, P>) => void;
}
export interface SetupStats<P> { setup: string; games: number; wins: Map<P, number>; meanReward: Map<P, number>; meanDecisions: number; meanMs: number; focusWinRate?: number }

/** Torneo: ogni configurazione gioca le stesse partite di partenza. Le vittorie in pareggio si dividono. */
export function tournament<S, M, P>(o: TournamentOptions<S, M, P>): SetupStats<P>[] {
  return o.setups.map(setup => {
    const wins = new Map<P, number>(), reward = new Map<P, number>();
    let decisions = 0, ms = 0;
    for (let i = 0; i < o.games; i++) {
      const seed = (o.firstSeed ?? 1) + i, rng = seeded(seed * 7919);
      const result = playMatch(o.game, o.newGame(seed, rng), setup.seats, rng);
      for (const w of result.winners) wins.set(w, (wins.get(w) ?? 0) + 1 / result.winners.length);
      for (const [p, r] of result.rewards) reward.set(p, (reward.get(p) ?? 0) + r / o.games);
      decisions += result.decisions / o.games; ms += result.ms / o.games;
      o.onGame?.(setup.name, i, result);
    }
    return { setup: setup.name, games: o.games, wins, meanReward: reward, meanDecisions: decisions, meanMs: ms,
      ...(setup.focus !== undefined ? { focusWinRate: (wins.get(setup.focus) ?? 0) / o.games } : {}) };
  });
}
/** Tabella leggibile dei risultati di un torneo. */
export function formatStats<P>(stats: SetupStats<P>[]): string {
  return stats.map(s => {
    const wins = [...s.wins].sort((a, b) => b[1] - a[1]).map(([p, w]) => `${String(p)} ${(100 * w / s.games).toFixed(0)}%`).join(' · ');
    const focus = s.focusWinRate !== undefined ? ` · giocatore osservato ${(100 * s.focusWinRate).toFixed(0)}%` : '';
    return `${s.setup}: ${s.games} partite · vittorie ${wins}${focus} · ${s.meanDecisions.toFixed(0)} decisioni, ${(s.meanMs / 1000).toFixed(1)} s a partita`;
  }).join('\n');
}
