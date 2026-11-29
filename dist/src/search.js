import { pick } from './rng.js';
/** Livelli di difficoltà pronti all'uso. */
export const LEVELS = {
    facile: { budget: 12, strategy: 'dimezzamento' },
    medio: { budget: 60, strategy: 'dimezzamento' },
    difficile: { budget: 200, strategy: 'dimezzamento' },
    esperto: { budget: 400, strategy: 'ismcts' },
};
const keyOf = (game, m) => game.moveKey ? game.moveKey(m) : JSON.stringify(m);
export const advance = (game, s, rng) => game.autoAdvance ? game.autoAdvance(s, rng) : s;
const view = (game, s, me, rng) => game.determinize ? game.determinize(s, me, rng) : s;
/** Completa la partita: con il `rollout` del gioco se c'è, altrimenti con mosse casuali. */
export function playout(game, start, me, rng, maxSteps = 5000) {
    if (game.rollout)
        return game.rollout(start, me, rng);
    let s = advance(game, start, rng);
    for (let step = 0; step < maxSteps && !game.isOver(s); step++) {
        const moves = game.legalMoves(s, rng);
        if (!moves.length)
            break;
        s = advance(game, game.apply(s, pick(moves, rng), rng), rng);
    }
    return s;
}
function halving(game, state, me, moves, o, rng) {
    const stats = moves.map(move => ({ move, key: keyOf(game, move), total: 0, visits: 0 }));
    let alive = stats.map((_, i) => i);
    const rounds = Math.max(1, Math.ceil(Math.log2(stats.length)));
    const mean = (i) => stats[i].total / Math.max(1, stats[i].visits);
    for (let round = 0; round < rounds && alive.length > 1; round++) {
        const each = Math.max(1, Math.floor(o.budget / rounds / alive.length));
        for (const i of alive)
            for (let k = 0; k < each; k++) {
                const d = view(game, state, me, rng);
                // La mossa riguarda ciò che `me` conosce, quindi vale anche nello stato rimescolato;
                // se il gioco la rifiuta (caso raro), quella simulazione conta come persa.
                stats[i].visits++;
                let next;
                try {
                    next = game.apply(d, stats[i].move, rng);
                }
                catch {
                    continue;
                }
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
function ismcts(game, state, me, o, rng) {
    const root = { key: 'radice', children: new Map(), visits: 0, total: 0, available: 0 };
    for (let it = 0; it < o.budget; it++) {
        let s = view(game, state, me, rng), node = root;
        // Selezione ed espansione: solo le mosse esistenti in questo mondo rimescolato.
        for (;;) {
            s = advance(game, s, rng);
            if (game.isOver(s))
                break;
            const player = game.currentPlayer(s);
            if (player === null)
                break;
            const moves = game.legalMoves(s, rng);
            if (!moves.length)
                break;
            const keyed = moves.map(m => ({ m, k: keyOf(game, m) }));
            for (const { k } of keyed) {
                const child = node.children.get(k);
                if (child)
                    child.available++;
            }
            const fresh = keyed.filter(({ k }) => !node.children.has(k));
            if (fresh.length) {
                const { m, k } = pick(fresh, rng);
                const child = { move: m, key: k, player, parent: node, children: new Map(), visits: 0, total: 0, available: 1 };
                node.children.set(k, child);
                node = child;
                s = game.apply(s, m, rng);
                break;
            }
            let best = null, bestScore = -Infinity, bestMove = null;
            for (const { m, k } of keyed) {
                const c = node.children.get(k);
                const score = c.total / c.visits + o.exploration * Math.sqrt(Math.log(Math.max(1, c.available)) / c.visits);
                if (score > bestScore) {
                    bestScore = score;
                    best = c;
                    bestMove = m;
                }
            }
            node = best;
            s = game.apply(s, bestMove, rng);
        }
        const end = playout(game, s, me, rng, o.maxPlayoutSteps);
        // Ogni nodo accumula l'esito per il giocatore che ha scelto quella mossa.
        for (let n = node; n && n !== root; n = n.parent) {
            n.visits++;
            n.total += game.reward(end, n.player);
        }
        root.visits++;
    }
    const ranking = [...root.children.values()].sort((a, b) => b.visits - a.visits)
        .map(c => ({ move: c.move, value: c.total / Math.max(1, c.visits), visits: c.visits }));
    if (!ranking.length)
        throw new Error('Nessuna mossa esplorata');
    return { ...ranking[0], alternatives: root.children.size, ranking };
}
/** Sceglie la mossa migliore per il giocatore di turno. */
export function decide(game, state, rng, options = {}) {
    const o = { budget: 60, strategy: 'dimezzamento', exploration: 0.7, maxPlayoutSteps: 5000, ...options };
    const me = game.currentPlayer(state);
    if (me === null)
        throw new Error(`${game.name}: nessun giocatore di turno`);
    const moves = game.legalMoves(state, rng);
    if (!moves.length)
        throw new Error(`${game.name}: nessuna mossa legale`);
    if (moves.length === 1)
        return { move: moves[0], value: 0, visits: 0, alternatives: 1, ranking: [{ move: moves[0], value: 0, visits: 0 }] };
    return o.strategy === 'ismcts' ? ismcts(game, state, me, o, rng) : halving(game, state, me, moves, o, rng);
}
/** Agente pronto all'uso: un livello ('facile'…'esperto') oppure opzioni su misura. */
export function searchAgent(game, level = 'medio') {
    const options = typeof level === 'string' ? LEVELS[level] : level;
    return { name: typeof level === 'string' ? `Agente ${level}` : `Agente (${options.budget ?? 60})`, choose: (s, _p, rng) => decide(game, s, rng, options).move };
}
/** Giocatore casuale: utile come termine di paragone minimo. */
export function randomAgent(game) {
    return { name: 'Casuale', choose: (s, _p, rng) => pick(game.legalMoves(s, rng), rng) };
}
