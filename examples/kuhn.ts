// Poker di Kuhn: 3 carte (J, Q, K), una coperta a testa, posta 1 a testa. Il primo passa o punta 1;
// a una puntata si risponde vedendo o lasciando; dopo un passaggio l'altro può passare o puntare.
// È il classico gioco minimo con informazione nascosta: bluffare e leggere l'avversario contano.
import { shuffle, type Game } from '../src/index.js';

export type KuhnMove = 'passa' | 'punta' | 'vedi' | 'lascia';
export interface KuhnState { cards: [number, number]; hidden: number; history: KuhnMove[]; turn: 0 | 1; result: [number, number] | null }
export const newKuhn = (rng: () => number): KuhnState => {
  const deck = shuffle([1, 2, 3], rng);
  return { cards: [deck[0], deck[1]], hidden: deck[2], history: [], turn: 0, result: null };
};
const settle = (s: KuhnState, pot: number, winner: 0 | 1 | 'carte'): [number, number] => {
  const w = winner === 'carte' ? (s.cards[0] > s.cards[1] ? 0 : 1) : winner;
  return w === 0 ? [pot / 2, -pot / 2] : [-pot / 2, pot / 2];
};
export const kuhn: Game<KuhnState, KuhnMove, 0 | 1> = {
  name: 'Poker di Kuhn',
  players: () => [0, 1],
  currentPlayer: s => (s.result ? null : s.turn),
  legalMoves: s => (s.history.at(-1) === 'punta' ? ['vedi', 'lascia'] : ['passa', 'punta']),
  apply: (s, m) => {
    if (!kuhn.legalMoves(s, Math.random).includes(m)) throw new Error('Mossa non valida');
    const h = [...s.history, m], next: KuhnState = { ...s, history: h, turn: s.turn === 0 ? 1 : 0 };
    const k = h.join(' ');
    if (k === 'passa passa') next.result = settle(s, 2, 'carte');
    else if (m === 'vedi') next.result = settle(s, 4, 'carte');
    else if (m === 'lascia') next.result = settle(s, 2, s.turn === 0 ? 1 : 0);
    return next;
  },
  isOver: s => s.result !== null,
  // Da −2 a +2 gettoni, riportato tra 0 e 1.
  reward: (s, p) => (s.result ? (s.result[p] + 2) / 4 : 0.5),
  determinize: (s, viewer, rng) => {
    const opp = viewer === 0 ? 1 : 0, pool = shuffle([s.cards[opp], s.hidden], rng);
    const cards: [number, number] = [...s.cards];
    cards[opp] = pool[0];
    return { ...s, cards, hidden: pool[1] };
  },
};
