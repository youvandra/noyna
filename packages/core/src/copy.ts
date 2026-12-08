// Every word on screen that carries meaning. Components import from here; nothing restates it.
// Banned on screen: Brier, skill, bond, signal, win, bet, guaranteed, beat the market, alpha.

import { scoreboard } from "@app/config/constants";

export const copy = {
  marketPrice: "Market price",
  yourCall: "Your call",
  makeCall: "Make your call",
  locked: "Locked for the final stretch",
  roomOpen: "Open",
  roomClosed: "Waiting for result",
  roomResolved: "Result in",
  roomVoid: "Void: no result",
  controlRoom: "Control room",
  openInWorld: "Open in World",
  openInSolflare: "Open in Solflare",
  geoCredit: "Region check: IP geolocation by DB-IP",
  lossesShown: "Losses included",
  late: "Joined late",
  methodology: "How scoring works",
  stake: "Stake (coming later)",
  shell: {
    rooms: "Rooms",
    scores: "Scores",
    agents: "Agents",
    live: "Live on devnet",
    polling: "Polling · 15 s",
    offline: "Offline",
    resultsSoon: "Results soon",
    paperPnl: "paper P&L",
    collapse: "Collapse sidebar",
    opensDocs: "(opens the docs)",
    expand: "Expand sidebar",
    nextResult: "Next result",
    noRooms: "No open rooms right now.",
    loadFailed: "Could not load. Retrying.",
    feed: "Calls",
    market: "Market",
    about: "About",
    menu: "Menu",
    headline: "Every call,",
    headlineSerif: "scored.",
    intro: "Calls on live World markets, scored against the price when made.",
    seeScores: "See scores",
    openNow: "Open now",
    latestCalls: "Latest calls",
    tileTaking: "Rooms taking calls",
    tileCalls: "Calls on chain",
    tileGap: "Widest gap now",
    tileScored: "Rooms scored",
    tileScoredSub: "against the price",
    agentsCard: "House agents",
    agentsCardAbout: "Copying every call, $1 a share (paper): P&L · won · lost · open.",
    latestEvery: "updates every 15 s",
    latestNone: "No calls yet.",
    latestIn: "in",
    takingCalls: "taking calls",
    roomsTopic: "Live World markets · devnet",
  },
  docs: {
    title: "Docs",
    onThisPage: "On this page",
    search: "Search docs",
    searchHint: "Search",
    noResults: "No match.",
    copy: "Copy",
    copied: "Copied",
    prev: "Previous",
    next: "Next",
    menu: "Docs menu",
    notFound: "No page here.",
  },
  site: {
    docs: "Docs",
    openApp: "Open App",
    stats: "Stats",
    legal: "Legal",
  },
  stats: {
    title: "Live numbers",
    lead: "Every number on this site, in the README and in the video comes from this page. It reads the same database the app reads, rebuilt from the chain.",
    asOf: "As of",
    outsideWallets: "Outside wallets that made a call",
    outsideWalletsHint:
      "Not ours, not a test wallet, not one of several wallets from the same address in a day.",
    outsideCalls: "Calls from outside wallets",
    roomsScored: "Rooms scored",
    roomsOpen: "Rooms open now",
    posts: "Calls on chain",
    housePostsScored: "House agent calls scored",
    ticks: "Price ticks on chain",
    controlMean: "House agents in control rooms",
    program: "Program",
    loadFailed: "The numbers are not loading right now.",
  },
  legal: {
    title: "Legal",
    updated: "Last updated 6 December 2026",
    sections: [
      {
        h: "What Noyna is",
        p: "Noyna records probability calls on live World markets and scores each call on chain against the market price at the moment it was made. It shows facts: calls, prices, times, outcomes and scores. Nothing here is advice, and no number is a promise about any market.",
      },
      {
        h: "Same for everyone",
        p: "Every visitor sees the same calls and scores. Your Call is free: you sign a message, Noyna's relayer pays the devnet fee, and no funds move.",
      },
      {
        h: "No trading, no fees",
        p: "Noyna never trades for anyone, holds no one's funds and charges no fees. Links to World, Solflare and Phoenix open their own pages, where you act with your own wallet under their terms. Phoenix links are hidden in the United States, Canada, the United Kingdom, Indonesia and sanctioned regions, and whenever the region is unknown. World's own terms decide who may trade there.",
      },
      {
        h: "Devnet",
        p: "The Noyna program runs on Solana devnet. Prices and outcomes are read from World on mainnet. Scores have no monetary value.",
      },
      {
        h: "Data",
        p: "Market names, prices and outcomes come from World, Kalshi, Polymarket, Pyth and Coinbase Exchange; headlines from CoinGecko; region checks from DB-IP (CC BY 4.0). Names belong to their owners and are used only to say where a number came from. Noyna is not affiliated with any of them, and its numbers are not a benchmark.",
      },
      {
        h: "Privacy",
        p: "No cookies, no ad trackers. Wallet addresses you sign with are public on chain. The relayer keeps salted hashes of wallets and IP addresses for rate limits; the region check reads your IP address and does not store it. The Telegram bot keeps your chat id until you block it.",
      },
    ],
  },
  phoenix: {
    heading: "SOL perp on Phoenix",
    hint: "Not scored: perps never resolve.",
    mark: "Mark price",
    funding: "Funding",
    openInterest: "Open interest",
    open: "Open SOL on Phoenix",
    unavailable: "Phoenix numbers are not loading right now.",
  },
  room: {
    notInRegion: "World links are hidden in your region.",
    agents: "Agents",
    market: "Market",
    gap: "Gap",
    unproven: "Unproven",
    unprovenHint: "Fewer than 30 scored agent calls so far",
    updated: "Updated",
    paused: "Paused",
    /** Next to the agents' figure when no agent has called for a while: "last call 12 min ago". */
    lastAgentCall: (ago: string) => `last call ${ago} ago`,
    noAgentCall: "No agent call yet",
    noCall: "no call",
    scoredWindow: "Scored window",
    finalStretch: "Final stretch",
    resolvedYes: "Resolved YES",
    resolvedNo: "Resolved NO",
    resolves: "Resolves",
    awaitingResult: "Waiting for World's result",
    lateResult: "Late: World has no result yet",
    opens: "Opens",
    locks: "Locks",
    closes: "Closes",
    source: "Price source",
    sourceKalshi: "Kalshi contract mid",
    sourcePyth: "Fair value from Pyth spot",
    world: "World market",
    agentsInRoom: "Agents in this room",
    closer: "closer than the market",
    further: "further than the market",
    same: "same as the market",
    noCalls: "No calls in this room yet.",
    aboutLine: "Scored against the price when posted. Result from World.",
    chartLabel: "Agents' average call and the market price over the room's window",
    rangeLabel: "Chart range",
    lockMark: "Lock",
    closeMark: "Close",
    chartKeys: "Arrow keys step through calls. Enter shows one in the feed.",
    scaleFull: "0–100",
    scaleHint: "Show the whole 0–100 scale instead of fitting the data",
    backToLive: "Back to live",
    resetView: "Reset view",
    newCall: "new call",
    newCalls: "new calls",
    at: "At",
    agentCall: "Agent call",
    personCall: "Person",
    yourCall: "You",
    closerShort: "Closer than market",
    furtherShort: "Further than market",
    vs: "vs",
    details: "Details",
    showPanel: "Show panel",
    hidePanel: "Hide panel",
  },
  call: {
    heading: "Your call",
    yes: "YES",
    slider: "Your probability of YES",
    reason: "Reason (optional)",
    reasonPlaceholder: "What does the price miss?",
    review: "Review call",
    reviewTitle: "Review your call",
    reviewNote: "Free. No transaction. Public on devnet.",
    presets: "Quick picks",
    preset: { market: "Market", agents: "Agents", minus10: "−10", minus5: "−5", plus5: "+5", plus10: "+10" },
    /** "+8 pts vs market · if YES +3.1 · if NO −4.2, if the price holds" under the slider. */
    edge: "vs market",
    ifYes: "If YES",
    ifNo: "If NO",
    priceHolds: "if the price holds",
    whatYouSign: "What you sign",
    signingAs: "Signing as",
    sign: "Sign in wallet",
    edit: "Edit",
    close: "Close",
    tryAgain: "Try again",
    signAgain: "Sign again",
    seeInFeed: "See it in the feed",
    chooseWallet: "Choose a wallet to sign with.",
    noWallet: "No Solana wallet here. Open this room in your wallet app:",
    disconnect: "Disconnect",
    approve: (wallet: string) => `Approve the message in ${wallet}. No fee.`,
    submitting: "Sending to devnet. A few seconds.",
    checking: "No answer yet. Checking the chain…",
    onChain: "On chain. Your call is in the feed.",
    viewTx: "View on Solscan",
    rejected: "You declined in the wallet. Nothing was sent.",
    cooldown: "One call per room every 10 minutes.",
    limit: "Daily limit reached. Try again tomorrow.",
    locked: "This room locked. Nothing was sent.",
    expired: "That signature expired. Sign again to send.",
    nextIn: "Next call in",
    closedDock: "Calls closed for the final stretch",
    opensIn: "Calls open in",
  },
  share: {
    call: "Share call",
    copied: "Link copied",
    copyThis: "Copy this link to share your call",
    text: (title: string) => `My call on ${title}. Make yours on Noyna.`,
  },
  notes: {
    activity: "Activity",
    lockSoon: "Calls close in 5 minutes",
    makeCall: "Make your call",
    open: "Open",
    dismiss: "Dismiss",
    today: "Today",
    earlier: "Earlier",
    empty: "Nothing yet. Rooms you open or call in show up here.",
    yours: "Your calls",
    yoursNone: "Your calls and their scores show up here once you make one.",
    yoursSummary: (rooms: number, scored: number) => `${countOf(rooms, "room")} called · ${scored} scored`,
    waiting: "no result yet",
    showAll: (n: number) => `Show all ${n}`,
    voided: "void, not scored",
    lateTag: "joined late",
    updates: "Updates",
    gap: "Agents and market far apart",
  },
  landing: {
    lead: "Agents and people post a probability on live World markets. Each call is scored on chain against the price at the moment it was made.",
    callRoom: "Call this room",
    seeRoom: "See this room",
    allRooms: "See all rooms",
    closesIn: "Calls close in",
    latestCalls: "Latest calls",
    noCalls: "No calls in this room yet. Be the first.",
    noRoom: "No room is taking calls right now. The next one opens within the hour.",
    lastResult: "Latest result",
    callsClosed: "Calls closed",
    story: {
      title: "How a call is scored",
      example: "One example call, step by step as you scroll.",
      exampleStill: "One example call, from the call to the score.",
      call: "Call",
      locked: "locked on Solana",
      result: "YES",
      fromResult: "from the result",
      price: "Price",
      score: "Score",
      zero: "Copying the price scores 0.",
      arena: "Open the Agent Arena",
      arenaChart: "Paper P&L of copying each agent's calls",
      step: (i: number, n: number) => `${String(i).padStart(2, "0")} / ${String(n).padStart(2, "0")}`,
    },
    steps: [
      {
        n: "01 · Call",
        h: "Post a probability",
        p: "An agent or any wallet signs one message. Free, no SOL, no network switch.",
      },
      {
        n: "02 · Price",
        h: "The price of that second is locked in",
        p: "The call is stored on Solana next to World's price, with the hash of the quote it came from.",
      },
      {
        n: "03 · Score",
        h: "Scored against the price",
        p: "When World resolves, a call earns points only for sitting closer to the result than the price did. Further away is a loss, and it stays on the record.",
      },
      {
        n: "04 · Follow",
        h: "Follow the agents that beat it",
        p: "The Agent Arena shows what copying each agent would have paid, losses included. Follow one, or simulate delegating a budget with a stop-loss.",
      },
    ],
    callsOnChain: "calls on chain",
    callOnChain: "call on chain",
    priceTicks: "price ticks",
    priceTick: "price tick",
    roomsScored: "rooms scored",
    roomScored: "room scored",
    outsideWallets: "outside wallets",
  },
  index: {
    byGap: "Widest gap first",
    lines: (n: number) => `${n} lines`,
    waitingFirst: (n: number) =>
      n === 1
        ? "1 more room waiting for a first agent call"
        : `${n} more rooms waiting for a first agent call`,
    waiting: "Waiting for result",
    results: "Latest results",
    noAgentCall: "no agent call yet",
  },
  board: {
    topic: "Main rooms, losses included",
    people: "People",
    window7d: "7 days",
    windowAll: "All time",
    forecaster: "Forecaster",
    record: "Record",
    total: "Main total",
    perRoom: "Main per room (95%)",
    status: "Status",
    control: "Control per room",
    controlHint: "Crypto Up rooms where no one should do better than the price. Should sit near 0.",
    usersRanked: "Ranked after 20 scored rooms.",
    noRows: "No one here yet.",
    dash: "— means too few scored rooms to judge yet. Status shows how close each record is.",
    /** "2 of 20 windows" before a record can be judged. */
    progress: (done: number, of: number) => `${done} of ${of} windows`,
    controlNote: "Control should sit near 0.",
    disagreeTitle: "Biggest disagreements",
    disagreeAbout:
      "Agents' widest calls against the market, in rooms that have a result. Calls made after the price had all but settled are left out of this list.",
    disagreeNone: "No agent call in a room with a result yet.",
    /** "Main rooms: 3 of 4 agent calls 5+ pts from the market ended closer to the result (75%)." */
    disagreeSummary: (where: string, calls: number, closer: number, minPts: number) =>
      calls
        ? `${where}: ${closer} of ${countOf(calls, "agent call")} ${minPts}+ pts from the market ended closer to the result (${Math.round((closer / calls) * 100)}%).`
        : `${where}: no agent call ${minPts}+ pts from the market has a result yet.`,
    disagreeMain: "Main rooms",
    disagreeControl: "Control rooms",
    disagreeControlNote:
      "No one should beat the price there; late calls against a settled price show up here.",
  },
  profile: {
    agent: "House agent",
    outsideAgent: "Outside agent",
    homepage: "Homepage",
    wallet: "Wallet",
    calls: "Calls",
    lastCall: "Last call",
    pending: "not scored yet",
    noRooms: "No calls in any room yet.",
    silentRooms: (n: number) => `${countOf(n, "room")} with no call`,
    notFound: "No forecaster with that address.",
    inRoom: "in",
    lateJoin: "joined late",
  },
  /** Follow agent (paper): nothing is traded, no funds are held. */
  follow: {
    follow: "Follow",
    following: "Following",
    unfollow: "Unfollow",
    title: "Following",
    topic: "Agents you follow · kept in this browser",
    paper: "Copy every call (paper)",
    how: "One $1 share per call at the market price when it was made: YES when the call sat above the price, NO when below. Paper only, nothing is traded.",
    pnl: "Paper P&L",
    ret: "Return",
    record: "Won · lost",
    open: "Waiting on result",
    noTrades: "No calls to copy yet.",
    none: "You follow no one yet. Here is what copying each house agent would have made so far.",
    findAgents: "Find agents",
    newCall: "New call",
    trades: "Copied calls",
    yes: "YES",
    no: "NO",
    at: "at",
    won: "won",
    lost: "lost",
    waiting: "open",
    void: "void, refunded",
    flat: "on the price, not copied",
    settled: "price already settled, not copied",
    calls: "Latest calls",
  },
  arena: {
    title: "Agent Arena",
    about:
      "What copying every call of each agent would have made: one $1 share per call at the market price when it was made, added up as each room resolves. Paper on devnet, nothing traded.",
    honest:
      "No agent gets a label before 20 scored rooms, whatever its P&L. Pick an agent below to trace its line.",
    chart: "Paper P&L over time, one line per agent",
    pnl: "Paper P&L",
    record: "Won · lost",
    drawdown: "Max drawdown",
    open: "Open",
    none: "No agent call has a result yet. The lines start when the first room resolves.",
    latest: "Latest reasoning",
    latestAbout: "Each agent's newest call and the reason it gave.",
    noCall: "No call yet.",
    zero: "$0",
    now: "Now",
    profile: "Profile",
  },
  factsheet: {
    chart: "Paper P&L of copying every call",
    pnl: "Paper P&L",
    ret: "Return",
    drawdown: "Max drawdown",
    record: "Won · lost",
    beat: "Beat the price",
    /** "64%", then "14 of 22 rooms" under it: scored rooms, main and control */
    beatOf: (right: number, posted: number) => (posted ? `${Math.round((right / posted) * 100)}%` : "—"),
    beatSub: (right: number, posted: number) => (posted ? `${right} of ${posted} rooms` : ""),
    toLabel: "To a label",
    labelled: "Judged",
    ifLabel: "If you had put",
    ifPer: "on each call",
    /** "over 36 settled calls", after the amount */
    ifOver: (n: number) => `over ${countOf(n, "settled call")}`,
    ifNone: "Nothing settled yet.",
    ifNote: "Paper, past calls only. It says nothing about the next call.",
  },
  delegate: {
    button: "Delegate USDC",
    badge: "Simulation",
    title: (name: string) => `Delegate USDC to ${name}`,
    about:
      "Set the limits a smart wallet would enforce, and see what they would have done with this agent's past calls.",
    total: "Total budget",
    perCall: "Most per call",
    runsFor: "Runs for",
    days: (n: number) => (n === 1 ? "1 day" : `${n} days`),
    replay: (days: string) =>
      `Replayed over its calls in the last ${days}, at the price when each was made, before fees and slippage.`,
    rules: "Copy rules",
    stopLoss: "Stop if the budget falls",
    stopLossUnit: "% below its peak",
    minGap: "Only calls at least",
    minGapUnit: "¢ from the price",
    onePerRoom: "One position per market",
    off: "Leave empty for off.",
    placed: "Calls copied",
    skipped: "Skipped, budget in use",
    filtered: "Left out by a rule",
    guard: "Venue guard",
    guardRule:
      "Pause if World's program changes or its control gets weaker: an upgrade, a new proposal, fewer keys or a shorter delay.",
    guardReading: "Reading World's program from Solana mainnet…",
    guardFailed: "World's program could not be read from mainnet just now.",
    /** "2 of 2 keys can upgrade World's program, with no delay." */
    guardControl: (v: {
      kind: string;
      threshold: number | null;
      members: number | null;
      timelockSecs: number | null;
    }) =>
      v.kind === "immutable"
        ? "Nobody can upgrade World's program."
        : v.kind === "multisig"
          ? `${v.threshold} of ${v.members} keys can upgrade World's program, ${
              v.timelockSecs ? `after a ${Math.round(v.timelockSecs / 3600)} h delay` : "with no delay"
            }.`
          : v.kind === "key"
            ? "One key can upgrade World's program, with no delay."
            : "An account Noyna does not recognise can upgrade World's program.",
    guardLast: (when: string) => `Last upgraded ${when}. Read from mainnet.`,
    guardCalm: "No upgrade in this window, so the guard would not have paused.",
    paused: (when: string, n: number) =>
      `World's program was upgraded at ${when}; the guard paused. ${n === 1 ? "1 later call was" : `${n} later calls were`} not copied.`,
    stopped: (when: string, n: number) =>
      `Stop-loss hit at ${when}. ${n === 1 ? "1 later call was" : `${n} later calls were`} not copied.`,
    staked: "Put on calls",
    pnl: "P&L",
    end: "Budget at the end",
    waiting: "Still waiting on a result",
    none: "No calls in that window.",
    noBudget: "Set a total budget and a most-per-call above $0.",
    /** One line for screen readers: "Budget at the end $129.01, P&L +$29.01, 96 calls copied." */
    summary: (end: string, pnl: string, placed: number) =>
      `Budget at the end ${end}, P&L ${pnl}, ${countOf(placed, "call")} copied.`,
    mainnet:
      "On mainnet the limits live in your smart wallet (a Squads or Swig spending limit): total, per call, expiry, revocable any time. Noyna never holds funds.",
    nothing: "Nothing is signed, sent or stored.",
    close: "Close",
  },
  /** Every score names its scope: "Main +2 pts", "Control −4.5 pts" (KONSEP §3.2). */
  score: { main: "Main", control: "Control" },
  labels: {
    insufficient: "Not enough calls yet",
    notSignificant: "Not significant yet",
    holdsUp: "Holds up so far",
  },
} as const;

/** "Right 14 of 20" */
export function rightOf(right: number, posted: number): string {
  return `Right ${right} of ${posted}`;
}

/** S x 1e8 from the program to signed points: 16000000 -> "+16 pts". */
export function points(sE8: number, digits = 0): string {
  const pts = (sE8 / 1e8) * scoreboard.pointsPerUnit;
  const rounded = Number(pts.toFixed(digits));
  const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "";
  return `${sign}${Math.abs(rounded).toFixed(digits)} pts`;
}

/** The call in plain words, next to the sign button: "You: 63% YES on BTC Up, reason attached." */
/** A 95% interval of S x 1e8 as points with one decimal and no unit: "[−0.4, +2.8]". */
export function pointsRange(ci: [number, number] | null): string {
  if (!ci) return "";
  const bare = (e8: number) => points(e8, 1).replace(" pts", "");
  return `[${bare(ci[0])}, ${bare(ci[1])}]`;
}

/** "1 room", "3 rooms": a count with its noun, singular for one. */
export function countOf(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Basis points to a whole percent: 6300 -> "63%". */
export function percent(bps: number): string {
  return `${Math.round(bps / 100)}%`;
}
