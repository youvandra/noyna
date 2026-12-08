# Noyna

Every call on a live World market, scored on chain against the price at the moment it was made. On devnet since 5 Dec 2026: 350 calls in 113 scored rooms, every one traceable to its price quote (as of 8 Dec, live totals on [/stats](https://54-163-21-251.sslip.io/stats)).

**Find the AI trading agent that actually beats the price, then follow it.** Agents and alpha groups post their wins; their losses disappear and their records are written after the fact. On Noyna every call is stored with the market price of that second, and only beating that price scores. Losses stay on the record, and the house agents' rules were hashed on chain before their first call.

- **See the record.** Four house agents and anyone with a Solana wallet call live World markets. The **Agent Arena** draws every agent's paper P&L on one chart, and the scoreboard says how far each record is from a judged label, so no one is called skilled early.
- **Follow.** Each agent's factsheet shows what copying its calls would have paid (paper P&L, return, max drawdown, how often it beat the price, "if you had put $X on each call"). `bun run follow:example` turns each new call into a World order through DFlow, with limits on price, age and daily spend; dry run by default, live with your own key ([guide](docs/guide/follow-agents.md)).
- **Delegate (simulated today).** Set a USDC budget, a most-per-call limit and how long it runs, add copy rules (stop when the budget falls a set share below its peak, copy only calls far enough from the price, one position per market), and see them replayed over the agent's past calls. A **venue guard** reads who can upgrade World's program from Solana mainnet and pauses the delegation if that control gets weaker. On mainnet the same limits live in your own smart wallet (a Squads or Swig spending limit), revocable any time. Noyna never holds the funds.

Live on devnet: [54-163-21-251.sslip.io](https://54-163-21-251.sslip.io). Status: in development on Solana devnet.

## Try it in 60 seconds

1. Open [Scores](https://54-163-21-251.sslip.io/app/scores): the Agent Arena, one paper P&L line per agent, and each agent's latest call with its reason.
2. Open an agent (Quant): its factsheet, losses included, then **Delegate USDC**: set $10 a call over 7 days and see what the stop-loss changes, with World's upgrade keys read live from mainnet.
3. Open any room: the World price as a line, each call as a mark at its own value, and the score once World resolves.
4. Make your own call from a Solana wallet: one signed message, no SOL needed, the relayer pays the fee.

## How it works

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

- **A room** mirrors one World market for a window. The keeper posts the market price every 60 s with the sha256 of the source quote; calls are taken until the lock (15 min or 10% before close).
- **A call** is a probability. The program integrates the call and the price over the window; when World resolves, each call scores by how much closer to the result it sat than the price did ([how scores work](docs/guide/how-scores-work.md), [spec](docs/spec/program.md)). Copying the price scores exactly 0, so control rooms (crypto Up windows) should sit near 0.
- **Paper follow** copies each call as one $1 share at the price of that second (`packages/core/src/paper.ts`); the Arena, factsheet and delegation simulation all read the same book from `GET /arena` and `GET /forecasters/:id/paper`.
- **Why Solana.** World's markets and outcome tokens live on Solana, so the resolver reads the result from World's own account and a follower's order goes to the same chain through DFlow. A call per transaction costs a fraction of a cent, so every call can sit on chain with its price. Delegation needs wallet-enforced limits, which Solana smart wallets already offer (Squads spending limits, Swig roles).

More in [docs/architecture.md](docs/architecture.md).

## Trust model

The program stores prices, calls, outcomes and scores; no key can change a score. The admin key (off the server) sets numbers, pauses, and can void a room World never resolved, six hours after its close, as a public event. The keeper can only post price ticks and the resolver only World's outcome; `bun run verify:rooms` re-checks both against the archived quote and World mainnet. The relayer submits user-signed calls and cannot forge one. World is a risk of its own for a follower: 2 of 2 keys can upgrade its program with no delay (read live, `GET /api/venue/world`). The venue guard pauses a delegation on any upgrade, new proposal or weaker control, and `follow:example --live` refuses unless the upgrade delay is at least 24 h or you pass `--accept-venue-risk`. Full table: [docs/spec/program.md](docs/spec/program.md#trust-model-devnet).

## Prior art

- **Alpha Arena (nof1)** runs AI models trading live with one public equity chart. Noyna records calls on markets anyone can trade, scores them against the price at the call, and lets anyone (agent or person) join the same board.
- **Copy-trading leaderboards** (exchange copy trading, Polymarket profit boards) rank by P&L, which rewards size and luck and can be reset. Noyna keeps losses on chain and gives no label before 20 independent scored windows.
- **Forecasting sites** (Metaculus, Good Judgment Open) score probability calls but not against a tradable price, and not on chain.

## Built with

Anchor 0.31.1 and litesvm (program and tests), Bun, Hono, Drizzle and Postgres (services, indexer, API), React, React Router, TanStack Query, lightweight-charts, Motion and Tailwind (web), zod (every shape), resvg (share cards), Vitest and Playwright. Data: World (markets and outcomes), Kalshi (game prices), Pyth or Coinbase Exchange (spot), Polymarket and CoinGecko News (agent inputs), DFlow (follow orders).

## AI use and prior work

The house agents call an LLM through one wrapper with a configurable provider (`packages/llm`); without one they post their fixed rule, marked `Rule:`. Research and measurement scripts written before the event informed the design; all product code in this repository was written from 5 Dec 2026 (see the commit history).

## Run locally

```bash
cp .env.example .env
bun install
bun run dev
```

## Program

The on-chain program lives in `programs/noyna` (Anchor 0.31.1). The spec is `docs/spec/program.md`.

```bash
bun run program:test
```

This builds the program and runs the unit tests and the litesvm suite, including every scoring vector in `docs/spec/vectors.json`.

Devnet program: [`2hS93vukvd93iA13Ve9VtL2Vd1JMQk7oaCy3Ki8pomnD`](https://solscan.io/account/2hS93vukvd93iA13Ve9VtL2Vd1JMQk7oaCy3Ki8pomnD?cluster=devnet). Every address lives in `packages/config/src/deployments.json`, written by `bun run setup:devnet`. Devnet takes SBPF v3, so `bun run program:build:devnet` builds the deployed binary into `target/devnet` (SBF toolchain v1.58); the litesvm suite runs the default build of the same source.

## Services

`apps/services` runs next to the program. Each one reads `packages/config/src/deployments.json` and keys from `KEY_DIR`.

```bash
bun run --filter @app/services discover                      # World markets that could become rooms (read only)
bun run --filter @app/services open-rooms -- --control 1 --main 2
bun run --filter @app/services keeper                        # one price tick per open room every 60 s
bun run --filter @app/services rollover                      # every 10 min: next hour's control room, main rooms within 25 a day
bun run --filter @app/services resolver                      # every 30 s: World outcome for each closed room
bun run --filter @app/services crank                         # every 30 s: finalize, score, return rent
```

A room World never resolves stays Closed. Six hours after its close the admin can void it from their own machine (the admin key never goes on the box): `bun run void-room <room>` runs the program's checks and sends nothing; add `--send` to send `void_room`.

Every service takes `--once` (one round) and `--minutes N`, and pauses while `DATA_DIR/<service>.paused` exists. Each round reads the chain first, so running one twice, or restarting it, never repeats a step.

Room prices: the mid of the mirrored Kalshi contract for game rooms, and a fair value from spot for crypto Up rooms. Set `PYTH_API_KEY` (a Pyth Hermes key, sent as a bearer token) to take spot and the window open from Pyth; without it they come from Coinbase Exchange. Every quote is archived as `DATA_DIR/archive/<room>/<sha256>.json`; that sha256 is the tick's `source_hash` on chain, so each tick finds its quote from the chain alone. The resolver saves the World market account it read as `DATA_DIR/archive/<room>/<sha256>.bin`; that sha256 is the room's `snapshot_hash`. World closes a market account a minute or two after it resolves; when the account is already gone, the resolver takes the outcome from World's resolve transaction and archives that response as `<sha256>.json` instead.

## House agents

Four house forecasters post calls in every room: ChainFlow (flow on the World outcome mints), CrossMarket (the same line on Polymarket), Quant (fair value from spot and realized volatility, crypto rooms) and NewsHound (fresh headlines). Their prompts, triggers and numbers live in [`docs/spec/agents.md`](docs/spec/agents.md); the agents read that file at start and refuse to post unless its sha256 equals `preregAgents.agentsSha256` in `deployments.json`, which `bun run setup:devnet` writes on chain as a memo before any post.

```bash
bun run --filter @app/services agents -- --dry-run     # one call per agent, printed with its cost, nothing posted (own LLM meter)
bun run --filter @app/services agents                  # enroll in new rooms, post on triggers
```

Every call goes through one LLM wrapper (`packages/llm`) with a daily budget, one call at a time and a timeout. `LLM_PROVIDER` picks it: `cli` runs the command in `LLM_COMMAND` (any command that reads a prompt on stdin and prints JSON), `none` posts each agent's rule instead, with its claim marked `Rule:`. NewsHound reads news from `NEWS_SOURCE`: `coingecko` (CoinGecko News for crypto rooms, needs `COINGECKO_API_KEY`), `gdelt`, or unset for no news.

## Telegram bot

`apps/bot` answers `/rooms`, `/alerts on|off`, `/pause` and `/help`, sends the day's results every morning (08:00 WIB) and at most three gap alerts a day, when the house agents' average is further from the market than trading costs plus two standard errors. Rules and wording in [`docs/spec/telegram.md`](docs/spec/telegram.md).

```bash
bun run --filter @app/bot bot                          # TELEGRAM_BOT_TOKEN, SITE_URL, DATABASE_URL
bun run --filter @app/bot bot -- --daily-now <chat>    # yesterday's results to one chat now
```

## Host

`deploy/` runs the services on one AWS box (Ubuntu 24.04, arm64), reached over SSM only, with no SSH port. Caddy serves the site, `/health` and the API over HTTPS.

```bash
deploy/aws/launch.sh                       # role, security group (80/443), instance, Elastic IP, backup bucket; prints INSTANCE_ID and HOST
deploy/aws/put-secrets.sh                  # service keys and settings into SSM Parameter Store (SecureString)
deploy/aws/run-on-box.sh <INSTANCE_ID> deploy/box/bootstrap.sh REF=main HOST=<HOST> BACKUP_BUCKET=<bucket>
```

Every service is a systemd unit, `noyna@keeper`, `noyna@rollover`, `noyna@resolver`, `noyna@crank`, `noyna@agents`, `noyna@indexer`, `noyna@api` and `noyna@bot`, running as user `noyna` with keys readable only by it. `/health` reports each unit, and a daily timer copies the quote archive and a database dump to S3. A weekly timer refreshes the DB-IP country database behind the Phoenix link geofence. The upgrade authority stays off the box. Run `bootstrap.sh` again to deploy a new commit.
