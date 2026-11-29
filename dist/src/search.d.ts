import type { Agent, Game, RNG } from './types.js';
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
export interface Decision<M> {
    move: M;
    value: number;
    visits: number;
    alternatives: number;
    ranking: {
        move: M;
        value: number;
        visits: number;
    }[];
}
/** Livelli di difficoltà pronti all'uso. */
export declare const LEVELS: {
    readonly facile: {
        readonly budget: 12;
        readonly strategy: "dimezzamento";
    };
    readonly medio: {
        readonly budget: 60;
        readonly strategy: "dimezzamento";
    };
    readonly difficile: {
        readonly budget: 200;
        readonly strategy: "dimezzamento";
    };
    readonly esperto: {
        readonly budget: 400;
        readonly strategy: "ismcts";
    };
};
export type Level = keyof typeof LEVELS;
export declare const advance: <S, M, P>(game: Game<S, M, P>, s: S, rng: RNG) => S;
/** Completa la partita: con il `rollout` del gioco se c'è, altrimenti con mosse casuali. */
export declare function playout<S, M, P>(game: Game<S, M, P>, start: S, me: P, rng: RNG, maxSteps?: number): S;
/** Sceglie la mossa migliore per il giocatore di turno. */
export declare function decide<S, M, P>(game: Game<S, M, P>, state: S, rng: RNG, options?: SearchOptions): Decision<M>;
/** Agente pronto all'uso: un livello ('facile'…'esperto') oppure opzioni su misura. */
export declare function searchAgent<S, M, P>(game: Game<S, M, P>, level?: Level | SearchOptions): Agent<S, M, P>;
/** Giocatore casuale: utile come termine di paragone minimo. */
export declare function randomAgent<S, M, P>(game: Game<S, M, P>): Agent<S, M, P>;
