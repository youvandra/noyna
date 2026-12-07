// Team nicknames by league and Kalshi team code. World names a spread after the team
// ("TB Lightning -1.5"), but for codes shared across leagues it sometimes takes the wrong
// league's nickname ("TB Buccaneers -1.5" on a hockey game, "CHI Bears -17.5" on a basketball
// game). The house agents search Polymarket and the news by that nickname, so a wrong one means
// no match. Codes are Kalshi's (checked against its open NFL, NBA and NHL spread events).
import { TEAM_ALIASES } from "./match";

const NFL: Record<string, string> = {
  ARI: "Cardinals",
  ATL: "Falcons",
  BAL: "Ravens",
  BUF: "Bills",
  CAR: "Panthers",
  CHI: "Bears",
  CIN: "Bengals",
  CLE: "Browns",
  DAL: "Cowboys",
  DEN: "Broncos",
  DET: "Lions",
  GB: "Packers",
  HOU: "Texans",
  IND: "Colts",
  JAC: "Jaguars",
  KC: "Chiefs",
  LAC: "Chargers",
  LAR: "Rams",
  LV: "Raiders",
  MIA: "Dolphins",
  MIN: "Vikings",
  NE: "Patriots",
  NO: "Saints",
  NYG: "Giants",
  NYJ: "Jets",
  PHI: "Eagles",
  PIT: "Steelers",
  SEA: "Seahawks",
  SF: "49ers",
  TB: "Buccaneers",
  TEN: "Titans",
  WAS: "Commanders",
};

const NBA: Record<string, string> = {
  ATL: "Hawks",
  BKN: "Nets",
  BOS: "Celtics",
  CHA: "Hornets",
  CHI: "Bulls",
  CLE: "Cavaliers",
  DAL: "Mavericks",
  DEN: "Nuggets",
  DET: "Pistons",
  GSW: "Warriors",
  HOU: "Rockets",
  IND: "Pacers",
  LAC: "Clippers",
  LAL: "Lakers",
  MEM: "Grizzlies",
  MIA: "Heat",
  MIL: "Bucks",
  MIN: "Timberwolves",
  NOP: "Pelicans",
  NYK: "Knicks",
  OKC: "Thunder",
  ORL: "Magic",
  PHI: "76ers",
  PHX: "Suns",
  POR: "Trail Blazers",
  SAC: "Kings",
  SAS: "Spurs",
  TOR: "Raptors",
  UTA: "Jazz",
  WAS: "Wizards",
};

const NHL: Record<string, string> = {
  ANA: "Ducks",
  BOS: "Bruins",
  BUF: "Sabres",
  CAR: "Hurricanes",
  CBJ: "Blue Jackets",
  CGY: "Flames",
  CHI: "Blackhawks",
  COL: "Avalanche",
  DAL: "Stars",
  DET: "Red Wings",
  EDM: "Oilers",
  FLA: "Panthers",
  LA: "Kings",
  MIN: "Wild",
  MTL: "Canadiens",
  NJ: "Devils",
  NSH: "Predators",
  NYI: "Islanders",
  NYR: "Rangers",
  OTT: "Senators",
  PHI: "Flyers",
  PIT: "Penguins",
  SEA: "Kraken",
  SJ: "Sharks",
  STL: "Blues",
  TB: "Lightning",
  TOR: "Maple Leafs",
  UTA: "Mammoth",
  VAN: "Canucks",
  VGK: "Golden Knights",
  WPG: "Jets",
  WSH: "Capitals",
};

const LEAGUES: Record<string, Record<string, string>> = { NFL, NBA, NHL };

/** League from a Kalshi series or market ticker: "KXNHLSPREAD-26DEC07CBJTB-TB1" → "NHL". */
export function leagueOfTicker(ticker: string): string | null {
  return ticker.match(/^KX([A-Z]+?)(SPREAD|TOTAL|GAME)\b/)?.[1] ?? null;
}

/** The nickname for a team code in a league, or null when the table does not know it. */
export function teamNickname(league: string | null, code: string): string | null {
  if (!league) return null;
  return LEAGUES[league]?.[TEAM_ALIASES[code] ?? code] ?? null;
}

/**
 * A spread title with the league's own nickname: "TB Buccaneers -1.5 · CBJ vs TB (Dec 7)" in the
 * NHL becomes "TB Lightning -1.5 · CBJ vs TB (Dec 7)". Totals, unknown leagues and unknown codes
 * come back unchanged.
 */
export function fixTitle(title: string, league: string | null): string {
  const m = title.match(/^([A-Z]{2,4}) (.+?) ([+-]?\d+(?:\.\d+)?)((?: · .*)?)$/);
  if (!m?.[1] || !m[2] || !m[3]) return title;
  const nickname = teamNickname(league, m[1]);
  return nickname && nickname !== m[2] ? `${m[1]} ${nickname} ${m[3]}${m[4] ?? ""}` : title;
}
