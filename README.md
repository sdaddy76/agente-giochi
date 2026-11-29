# agente-giochi

Agente per giochi da tavolo, indipendente dal gioco: si scrive un **adattatore** con poche funzioni e
l'agente sa giocare, anche con carte coperte, ruoli segreti e mazzi da cui si pesca.

Come pensa: a ogni decisione prova le mosse possibili e per ciascuna gioca molte partite simulate fino
alla fine, dopo aver **rimescolato ciò che non può sapere** (mani avversarie, ordine dei mazzi, ruoli
nascosti). Sceglie la mossa che vince più spesso. Non bara: non guarda mai le carte nascoste vere.

## Installazione in un gioco

```bash
npm install github:sdaddy76/agente-giochi
```

## L'adattatore

```ts
import type { Game } from 'agente-giochi';

export const mioGioco: Game<Stato, Mossa, Giocatore> = {
  name: 'Mio gioco',
  players: s => [...],                 // tutti i giocatori
  currentPlayer: s => ...,             // chi deve scegliere adesso (null a fine partita)
  legalMoves: (s, rng) => [...],       // le mosse possibili adesso
  apply: (s, mossa, rng) => nuovoStato, // NON modificare s: restituire uno stato nuovo
  isOver: s => ...,
  reward: (s, giocatore) => 0..1,      // 1 vittoria, 0 sconfitta, valori intermedi per pareggi/piazzamenti

  // Facoltative
  determinize: (s, chiGuarda, rng) => ..., // informazioni nascoste rimescolate in modo coerente
  autoAdvance: (s, rng) => ...,            // fa muovere i BOT del gioco e le fasi senza scelte
  rollout: (s, chiGuarda, rng) => ...,     // fine partita veloce per le simulazioni (es. tutti BOT)
  moveKey: m => ..., describe: m => ...,
};
```

Regole d'oro:
1. `apply` non modifica lo stato che riceve.
2. `legalMoves` elenca solo mosse che `apply` accetta (il modo più sicuro: farle confermare al motore delle regole).
3. Se ci sono informazioni nascoste, `determinize` deve lasciare intatto tutto ciò che `chiGuarda` conosce
   (la sua mano, le carte giocate, ciò che ha spiato) e mescolare solo il resto.
4. `rollout` è il segreto della velocità: con un BOT a regole fisse le simulazioni costano millisecondi.

## Usarlo

```ts
import { searchAgent, playMatch, tournament, formatStats, seeded } from 'agente-giochi';

const agente = searchAgent(mioGioco, 'medio');          // 'facile' | 'medio' | 'difficile' | 'esperto'
const mossa = agente.choose(stato, giocatore, seeded(1)); // una decisione

// Una partita: chi guida ogni giocatore (undefined = giocatore automatico del gioco)
const esito = playMatch(mioGioco, statoIniziale, g => (g === 'Rosso' ? agente : undefined), seeded(42));

// Torneo: le configurazioni giocano le stesse partite di partenza
console.log(formatStats(tournament({ game: mioGioco, newGame: (seme, rng) => nuovaPartita(rng), games: 100,
  setups: [{ name: 'agente sul Rosso', seats: g => (g === 'Rosso' ? agente : undefined), focus: 'Rosso' }] })));
```

| Livello | Simulazioni per decisione | Strategia |
|---|---|---|
| facile | 12 | dimezzamento |
| medio | 60 | dimezzamento |
| difficile | 200 | dimezzamento |
| esperto | 400 | ismcts (albero su più mosse) |

- **dimezzamento**: prova tutte le mosse e scarta via via la metà peggiore. Robusto con molte mosse.
- **ismcts**: costruisce un albero di più mosse in avanti, rimescolando le informazioni nascoste a ogni giro. Più forte dove conta pianificare.

## Sviluppo

La cartella `dist/` (JavaScript già compilato) è nel repository, così chi installa la libreria non deve
compilarla: dopo ogni modifica a `src/` lanciare `npm run build` e includere `dist/` nel commit.

## Esempi e test

- `examples/nim.ts`: informazione completa (l'agente trova la mossa vincente).
- `examples/kuhn.ts`: poker di Kuhn, informazione nascosta (l'agente guadagna contro il giocatore casuale).

```bash
npm install
npm test
```

## Giochi collegati

- **Linea Rossa – Crisi nel Golfo**: adattatore in `src/game-v3/ai/adapter.ts` del repository linea-rossa.
  Le mosse legali sono confermate dal motore del gioco; le simulazioni fanno giocare tutti come BOT.
