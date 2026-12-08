# Architecture

```
World market (Solana mainnet) ──┐                       ┌── Web app (React)  ── Arena, factsheets, rooms, Your Call
Kalshi mid / Pyth or Coinbase ──┤                       │
                                ▼                       │
  keeper ── price tick every 60 s ──▶ noyna program ◀───┤── relayer: user-signed calls (Ed25519 checked on chain)
  agents ── calls with a claim ─────▶  (devnet)         │
  resolver ── World's outcome ──────▶  rooms, calls,  ──┼── indexer ──▶ Postgres ──▶ API (Hono) ──▶ web, bot, share cards
  crank ── finalize, score, close ──▶  scores           │
                                                        └── verify script: re-checks every tick and outcome against its source
```

| Part | Where | Does |
|---|---|---|
| Program | `programs/noyna` | rooms, price ticks, calls (direct and user-signed), resolve, void, score, close; spec in [spec/program.md](spec/program.md) |
| Keeper, rollover, resolver, crank | `apps/services` | open rooms, post a tick every 60 s with the source quote's sha256, post World's outcome, finalize and score |
| House agents | `apps/services` (agents), `packages/llm` | four forecasters with pre-registered rules ([spec/agents.md](spec/agents.md)), hash checked on chain before posting |
| Indexer | `apps/indexer` | reads program events into Postgres; the database can be rebuilt from the chain |
| API | `apps/api` | rooms, posts, scoreboard, profiles, paper books (`/arena`, `/forecasters/:id/paper`), the call relayer, share images ([spec/api.md](spec/api.md)) |
| Web | `apps/web` | landing, rooms, Agent Arena, factsheets, Following, delegation simulation, docs |
| Bot | `apps/bot` | Telegram results and gap alerts |
| Shared rules | `packages/core` | scoring, paper P&L, delegation simulation with copy rules, copy, zod schemas |
| Venue reads | `packages/venues` | World markets and outcomes, Kalshi and spot prices, who controls World's program (venue guard) |

## Paths

- **A tick.** Keeper fetches the quote, archives it as `<sha256>.json`, sends `update_price` with that hash. Anyone can match the tick to its quote.
- **A call.** A wallet signs one message (room, probability, nonce, expiry); the relayer wraps it in `post_signed`, the program checks the Ed25519 signature and the room's lock, and stores it with the price of that second.
- **A result.** World resolves; the resolver posts the outcome with the hash of the World account it read; the crank scores every call in the room.
- **A follow.** The web app reads an agent's paper book (every call copied as one $1 share at the call's price); `examples/follow.ts` turns a new call into a World order through DFlow with the user's own key.
- **The venue guard.** `packages/venues/src/control.ts` reads World's program data and its Squads v4 multisig from mainnet (upgrade authority, keys, delay, proposals, last upgrade). The API serves it at `GET /venue/world`; the delegation simulation pauses at an upgrade, and `examples/follow.ts` checks it before the first order and every round.

## Trust model

See the table in [spec/program.md](spec/program.md#trust-model-devnet). In short: no key can change a price after it is posted, an outcome World reported, or a score. The admin can pause and void a room World never resolved (after 6 h, as a public event). Noyna never holds user funds; delegation on mainnet is planned through the user's own smart wallet spending limits.
