// Nim: due giocatori tolgono a turno 1, 2 o 3 pedine; chi prende l'ultima vince.
// Informazione completa: serve a verificare che l'agente trovi le mosse vincenti.
import type { Game } from '../src/index.js';

export interface NimState { heap: number; turn: 0 | 1; winner: 0 | 1 | null }
export const nim: Game<NimState, number, 0 | 1> = {
  name: 'Nim',
  players: () => [0, 1],
  currentPlayer: s => (s.winner === null ? s.turn : null),
  legalMoves: s => [1, 2, 3].filter(n => n <= s.heap),
  apply: (s, n) => {
    if (n < 1 || n > 3 || n > s.heap) throw new Error('Mossa non valida');
    const heap = s.heap - n;
    return { heap, turn: s.turn === 0 ? 1 : 0, winner: heap === 0 ? s.turn : null };
  },
  isOver: s => s.winner !== null,
  reward: (s, p) => (s.winner === p ? 1 : 0),
  describe: n => `toglie ${n}`,
};
