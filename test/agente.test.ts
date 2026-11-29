import test from 'node:test';
import assert from 'node:assert/strict';
import { decide, playMatch, randomAgent, searchAgent, seeded, tournament } from '../src/index.js';
import { nim, type NimState } from '../examples/nim.js';
import { kuhn, newKuhn } from '../examples/kuhn.js';

test('Nim: con 5 pedine toglie 1 (lascia un multiplo di 4), con entrambe le strategie', () => {
  for (const strategy of ['dimezzamento', 'ismcts'] as const) {
    const d = decide(nim, { heap: 5, turn: 0, winner: null }, seeded(1), { budget: 300, strategy });
    assert.equal(d.move, 1, strategy);
  }
});

test('Nim: da una posizione vincente l\'agente esperto batte quasi sempre il casuale', () => {
  const agent = searchAgent(nim, 'esperto'), random = randomAgent(nim);
  let wins = 0;
  for (let i = 0; i < 10; i++) {
    const r = playMatch<NimState, number, 0 | 1>(nim, { heap: 13, turn: 0, winner: null }, p => (p === 0 ? agent : random), seeded(i));
    if (r.winners[0] === 0) wins++;
  }
  assert.ok(wins >= 8, `vittorie ${wins}/10`);
});

test('Poker di Kuhn: la carta avversaria viene rimescolata, la propria resta', () => {
  const s = newKuhn(seeded(3));
  for (let i = 0; i < 20; i++) {
    const d = kuhn.determinize!(s, 0, seeded(i));
    assert.equal(d.cards[0], s.cards[0]);
    assert.deepEqual([d.cards[1], d.hidden].sort(), [s.cards[1], s.hidden].sort());
  }
});

test('Poker di Kuhn: con informazione nascosta l\'agente guadagna contro il casuale', () => {
  const agent = searchAgent(kuhn, { budget: 80 }), random = randomAgent(kuhn);
  let chips = 0;
  const hands = 400;
  for (let i = 0; i < hands; i++) {
    const rng = seeded(i), seat = (i % 2) as 0 | 1;
    const r = playMatch(kuhn, newKuhn(rng), p => (p === seat ? agent : random), rng);
    chips += r.state.result![seat];
  }
  assert.ok(chips / hands > 0.2, `gettoni medi ${(chips / hands).toFixed(2)}`);
});

test('torneo: stesse partite di partenza per ogni configurazione e statistiche coerenti', () => {
  const random = randomAgent(kuhn);
  const stats = tournament({ game: kuhn, newGame: (_s, rng) => newKuhn(rng), games: 30,
    setups: [{ name: 'A', seats: () => random, focus: 0 }, { name: 'B', seats: () => random, focus: 0 }] });
  assert.equal(stats.length, 2);
  for (const s of stats) {
    const total = [...s.wins.values()].reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(total - s.games) < 1e-9);
  }
  assert.deepEqual([...stats[0].wins], [...stats[1].wins]);
});
