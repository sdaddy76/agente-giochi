/** Generatore di numeri casuali in [0, 1): sempre passato esplicitamente, per partite ripetibili. */
export type RNG = () => number;
/**
 * Adattatore di un gioco: tutto ciò che l'agente deve sapere. Ogni gioco ne scrive uno.
 * S = stato della partita, M = mossa, P = identificativo del giocatore (es. 'Iran', 0, 'rosso').
 *
 * Regole d'oro:
 * - `apply` non modifica lo stato ricevuto: ne restituisce uno nuovo.
 * - `legalMoves` elenca solo mosse che `apply` accetta.
 * - `currentPlayer` è il giocatore che deve decidere adesso (anche per scelte fuori turno: veto, scarti…).
 */
export interface Game<S, M, P = string> {
    /** Nome del gioco, per log e statistiche. */
    readonly name: string;
    /** Tutti i giocatori della partita, nell'ordine in cui si vogliono vedere nelle statistiche. */
    players(state: S): P[];
    /** Chi deve scegliere adesso; `null` se la partita è finita. */
    currentPlayer(state: S): P | null;
    /** Mosse disponibili per `currentPlayer`. */
    legalMoves(state: S, rng: RNG): M[];
    /** Stato dopo la mossa. Può usare `rng` per dadi e pescate. */
    apply(state: S, move: M, rng: RNG): S;
    isOver(state: S): boolean;
    /** Esito per il giocatore, tra 0 (pessimo) e 1 (vittoria piena). Pareggi: valori intermedi. */
    reward(state: S, player: P): number;
    /**
     * Informazioni nascoste: copia dello stato come la vedrebbe `viewer`, con ciò che non conosce
     * (mani avversarie, ordine dei mazzi, ruoli segreti) rimescolato in modo coerente con quanto ha visto.
     * Se assente, il gioco è considerato a informazione completa.
     */
    determinize?(state: S, viewer: P, rng: RNG): S;
    /**
     * Fa avanzare da soli i giocatori automatici del gioco (BOT con regole proprie, fasi senza scelte).
     * Restituisce lo stato al primo momento in cui serve una decisione di un giocatore non automatico.
     */
    autoAdvance?(state: S, rng: RNG): S;
    /** Quali giocatori sono automatici in questo stato (non vanno chiesti all'agente). */
    isAutomatic?(state: S, player: P): boolean;
    /**
     * Fine partita veloce per le simulazioni (es. far giocare tutti come BOT). Se assente, l'agente
     * completa la partita con mosse casuali tra quelle legali: corretto ma più lento e più rumoroso.
     */
    rollout?(state: S, viewer: P, rng: RNG): S;
    /** Chiave testuale di una mossa (default JSON). Serve a confrontare e contare le mosse. */
    moveKey?(move: M): string;
    /** Descrizione leggibile di una mossa, per log e interfaccia. */
    describe?(move: M): string;
}
/** Chi sceglie le mosse di un giocatore: l'agente, un giocatore casuale, un BOT esterno, un umano… */
export interface Agent<S, M, P = string> {
    readonly name: string;
    choose(state: S, player: P, rng: RNG): M;
}
