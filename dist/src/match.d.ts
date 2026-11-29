import type { Agent, Game, RNG } from './types.js';
export interface MatchResult<S, P> {
    state: S;
    decisions: number;
    rewards: Map<P, number>;
    winners: P[];
    ms: number;
}
/**
 * Gioca una partita. `seats` dice chi guida ogni giocatore; i giocatori senza agente devono essere
 * automatici per il gioco (BOT gestiti da `autoAdvance`).
 */
export declare function playMatch<S, M, P>(game: Game<S, M, P>, start: S, seats: (player: P) => Agent<S, M, P> | undefined, rng: RNG, maxDecisions?: number): MatchResult<S, P>;
export interface TournamentOptions<S, M, P> {
    game: Game<S, M, P>;
    /** Nuova partita dal seme indicato (stessi semi = stesse partite di partenza, confronti onesti). */
    newGame: (seed: number, rng: RNG) => S;
    /** Configurazioni da confrontare: per ognuna, chi guida ciascun giocatore. */
    setups: {
        name: string;
        seats: (player: P) => Agent<S, M, P> | undefined; /** Giocatore di cui misurare le vittorie (facoltativo). */
        focus?: P;
    }[];
    games: number;
    firstSeed?: number;
    onGame?: (setup: string, index: number, result: MatchResult<S, P>) => void;
}
export interface SetupStats<P> {
    setup: string;
    games: number;
    wins: Map<P, number>;
    meanReward: Map<P, number>;
    meanDecisions: number;
    meanMs: number;
    focusWinRate?: number;
}
/** Torneo: ogni configurazione gioca le stesse partite di partenza. Le vittorie in pareggio si dividono. */
export declare function tournament<S, M, P>(o: TournamentOptions<S, M, P>): SetupStats<P>[];
/** Tabella leggibile dei risultati di un torneo. */
export declare function formatStats<P>(stats: SetupStats<P>[]): string;
