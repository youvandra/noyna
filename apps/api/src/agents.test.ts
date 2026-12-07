import { agentMessage } from "@app/core/agent";
import { utils } from "@coral-xyz/anchor";
import { Keypair } from "@solana/web3.js";
import nacl from "tweetnacl";
import { describe, expect, it } from "vitest";
import { checkListing } from "./agents";

const program = "2hS93vukvd93iA13Ve9VtL2Vd1JMQk7oaCy3Ki8pomnD";
const now = 1_796_640_000;

function body(
  wallet: Keypair,
  over: { name?: string; ts?: number; program?: string; signer?: Keypair } = {},
) {
  const message = agentMessage({
    program: over.program ?? program,
    authority: wallet.publicKey.toBase58(),
    name: over.name ?? "Tape Reader",
    homepage: "https://example.com",
    ts: over.ts ?? now,
  });
  const sig = nacl.sign.detached(new TextEncoder().encode(message), (over.signer ?? wallet).secretKey);
  return { message, signature: utils.bytes.bs58.encode(sig) };
}

describe("checkListing", () => {
  const w = Keypair.generate();

  it("accepts a fresh line signed by its wallet", () => {
    const r = checkListing(body(w), now, program);
    expect("listing" in r && r.listing.name).toBe("Tape Reader");
  });

  it("refuses another signer, another program, stale or future lines", () => {
    expect(checkListing(body(w, { signer: Keypair.generate() }), now, program)).toEqual({
      error: "The signature does not match the wallet in the line.",
    });
    expect(checkListing(body(w, { program: w.publicKey.toBase58() }), now, program)).toEqual({
      error: "That listing is for another program.",
    });
    expect(checkListing(body(w, { ts: now - 601 }), now, program)).toMatchObject({ error: /expired/ });
    expect(checkListing(body(w, { ts: now + 61 }), now, program)).toMatchObject({ error: /expired/ });
    expect(checkListing({ message: "hi", signature: "x".repeat(88) }, now, program)).toMatchObject({
      error: /not a Noyna agent listing/,
    });
    expect(checkListing(null, now, program)).toMatchObject({ error: /signed line/ });
  });
});
