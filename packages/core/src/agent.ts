// Outside agents (docs/guide/bring-your-agent.md): any wallet can list itself as an agent by
// signing one line of text. The listing is off chain and only names the wallet; its calls are
// ordinary signed calls, scored exactly like everyone else's.

export const AGENT_TAG = "noyna:agent:v1";
/** A signed listing is accepted for this long after it was made, and not from the future. */
export const AGENT_MESSAGE_TTL_S = 600;

const NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]{1,22}[A-Za-z0-9]$/;

export type AgentListing = { program: string; authority: string; name: string; homepage: string; ts: number };

/** Why a name or homepage is refused, as a sentence, or null when it is fine. */
export function listingProblem(name: string, homepage: string): string | null {
  if (!NAME.test(name) || /\s{2}/.test(name))
    return "A name is 3 to 24 letters, digits, spaces, dots, dashes or underscores, starting and ending with a letter or digit.";
  if (homepage) {
    if (homepage.length > 120 || homepage.includes("|")) return "Keep the homepage to one https link.";
    let url: URL;
    try {
      url = new URL(homepage);
    } catch {
      return "Keep the homepage to one https link.";
    }
    if (url.protocol !== "https:") return "Keep the homepage to one https link.";
  }
  return null;
}

/** The exact line the wallet signs: tag|program|authority|name|homepage|unix seconds. */
export function agentMessage(l: AgentListing): string {
  const problem = listingProblem(l.name, l.homepage);
  if (problem) throw new RangeError(problem);
  return [AGENT_TAG, l.program, l.authority, l.name, l.homepage, String(l.ts)].join("|");
}

export function parseAgentMessage(s: string): AgentListing | null {
  const parts = s.split("|");
  if (parts.length !== 6 || parts[0] !== AGENT_TAG) return null;
  const [, program = "", authority = "", name = "", homepage = "", ts = ""] = parts;
  if (!/^\d{1,12}$/.test(ts)) return null;
  if (listingProblem(name, homepage)) return null;
  return { program, authority, name, homepage, ts: Number(ts) };
}

/** Names compare without case or spacing, so "Quant" and "q uant" cannot both exist. */
export const nameKey = (name: string) => name.toLowerCase().replace(/[\s._-]/g, "");
