// POST /agents: a wallet lists itself as an outside agent by signing one line
// (`@app/core/agent`, docs/guide/bring-your-agent.md). Off chain, name only: its calls still go
// through POST /calls and are scored like anyone's. A new signed line from the same wallet renames it.

import { current } from "@app/config/deployments";
import { AGENT_MESSAGE_TTL_S, type AgentListing, nameKey, parseAgentMessage } from "@app/core/agent";
import { agentRequest } from "@app/core/schemas";
import { agents, type Db, forecasters } from "@app/db";
import { PublicKey } from "@solana/web3.js";
import { and, eq, ne } from "drizzle-orm";
import { decodeSignature, signatureValid } from "./relay";

export type ListReply =
  | { status: 201; body: { authority: string; name: string; homepage: string | null; listedAt: number } }
  | { status: 400 | 409; body: { error: string } };

const bad = (error: string): ListReply => ({ status: 400, body: { error } });

/** The signed line, checked without the database: format, program, freshness, signature. */
export function checkListing(
  body: unknown,
  now: number,
  program = current.programs.noyna,
): { listing: AgentListing; message: string; signature: string } | { error: string } {
  const req = agentRequest.safeParse(body);
  if (!req.success) return { error: "Send the signed line and its signature." };
  const l = parseAgentMessage(req.data.message);
  if (!l) return { error: "That line is not a Noyna agent listing. Build it with agentMessage()." };
  if (l.program !== program) return { error: "That listing is for another program." };
  if (l.ts > now + 60 || l.ts < now - AGENT_MESSAGE_TTL_S)
    return { error: "That listing expired. Sign a fresh one." };
  let authority: PublicKey;
  try {
    authority = new PublicKey(l.authority);
  } catch {
    return { error: "The wallet in the line is not a Solana address." };
  }
  const sig = decodeSignature(req.data.signature);
  if (!sig || !signatureValid(new TextEncoder().encode(req.data.message), sig, authority))
    return { error: "The signature does not match the wallet in the line." };
  return { listing: l, message: req.data.message, signature: req.data.signature };
}

export async function listAgent(db: Db, body: unknown, now: number): Promise<ListReply> {
  const checked = checkListing(body, now);
  if ("error" in checked) return bad(checked.error);
  const l = checked.listing;
  const req = { data: { message: checked.message, signature: checked.signature } };
  const key = nameKey(l.name);
  const house = await db
    .select({ name: forecasters.name, authority: forecasters.authority })
    .from(forecasters)
    .where(eq(forecasters.kind, "house"));
  if (house.some((h) => h.authority === l.authority)) return bad("House agents are named on chain already.");
  if (house.some((h) => h.name && nameKey(h.name) === key))
    return { status: 409, body: { error: "That name belongs to a house agent." } };
  const [taken] = await db
    .select({ authority: agents.authority })
    .from(agents)
    .where(and(eq(agents.nameKey, key), ne(agents.authority, l.authority)));
  if (taken) return { status: 409, body: { error: "Another agent has that name." } };

  const row = {
    authority: l.authority,
    name: l.name,
    nameKey: key,
    homepage: l.homepage || null,
    listedAt: l.ts,
    message: req.data.message,
    signature: req.data.signature,
  };
  const [prev] = await db
    .select({ listedAt: agents.listedAt })
    .from(agents)
    .where(eq(agents.authority, l.authority));
  if (prev && prev.listedAt >= l.ts)
    return bad("A newer listing from this wallet is already in. Sign a fresh one.");
  await db.insert(agents).values(row).onConflictDoUpdate({ target: agents.authority, set: row });
  return {
    status: 201,
    body: { authority: row.authority, name: row.name, homepage: row.homepage, listedAt: row.listedAt },
  };
}
