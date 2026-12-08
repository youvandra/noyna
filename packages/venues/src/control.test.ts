import { Keypair } from "@solana/web3.js";
import { describe, expect, it } from "vitest";
import { decodeMultisig, decodeProgramData, type VenueControl, venueWeaker } from "./control";

const programData = (slot: number, authority: Uint8Array | null) => {
  const b = Buffer.alloc(45);
  b.writeUInt32LE(3, 0);
  b.writeBigUInt64LE(BigInt(slot), 4);
  if (authority) {
    b[12] = 1;
    Buffer.from(authority).copy(b, 13);
  }
  return b;
};

const multisig = (threshold: number, timelock: number, txIndex: number, members: number, rent: boolean) => {
  const b = Buffer.alloc(8 + 64 + 22 + (rent ? 33 : 1) + 1 + 4 + members * 33);
  Buffer.from([224, 116, 121, 186, 68, 161, 79, 236]).copy(b, 0);
  let o = 72;
  b.writeUInt16LE(threshold, o);
  b.writeUInt32LE(timelock, o + 2);
  b.writeBigUInt64LE(BigInt(txIndex), o + 6);
  o += 22;
  b[o] = rent ? 1 : 0;
  o += (rent ? 33 : 1) + 1;
  b.writeUInt32LE(members, o);
  return b;
};

describe("venue control", () => {
  it("reads the upgrade authority and last deploy slot", () => {
    const key = Keypair.generate().publicKey;
    expect(decodeProgramData(programData(474_014_577, key.toBytes()))).toEqual({
      deploySlot: 474_014_577,
      authority: key,
    });
    expect(decodeProgramData(programData(9, null))).toEqual({ deploySlot: 9, authority: null });
    expect(decodeProgramData(Buffer.alloc(45))).toBeNull();
  });

  it("reads a Squads v4 multisig with or without a rent collector", () => {
    const want = { threshold: 2, timelockSecs: 0, txIndex: 40, members: 2 };
    expect(decodeMultisig(multisig(2, 0, 40, 2, false))).toEqual(want);
    expect(decodeMultisig(multisig(2, 0, 40, 2, true))).toEqual(want);
    expect(decodeMultisig(Buffer.alloc(200))).toBeNull();
  });

  it("names every way the venue got weaker since the baseline", () => {
    const base: VenueControl = {
      program: "p",
      kind: "multisig",
      authority: "a",
      multisig: "m",
      threshold: 2,
      members: 3,
      timelockSecs: 3600,
      txIndex: 40,
      deploySlot: 100,
      deployTs: null,
    };
    expect(venueWeaker(base, base)).toEqual([]);
    expect(venueWeaker(base, { ...base, members: 5 })).toEqual([]);
    const now = { ...base, threshold: 1, timelockSecs: 0, txIndex: 41, deploySlot: 101, authority: "b" };
    expect(venueWeaker(base, now)).toHaveLength(5);
    expect(venueWeaker({ ...base, kind: "immutable" }, { ...base, kind: "immutable" })).toEqual([]);
  });
});
