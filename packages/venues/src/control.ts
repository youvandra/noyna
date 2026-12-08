// Who can change a venue's program, read from mainnet (the venue guard). A follower's money sits
// in World's program while a copied call is open; whoever holds its upgrade authority can change
// that program. Squads v4 layout from squads-multisig-program 2.0.0 (state/multisig.rs).
import { venues } from "@app/config/constants";
import { type Connection, PublicKey } from "@solana/web3.js";

export const SQUADS_V4 = new PublicKey("SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf");
const LOADER = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
/** sha256("account:Multisig")[..8] */
const MULTISIG_DISC = Buffer.from([224, 116, 121, 186, 68, 161, 79, 236]);

export type VenueControl = {
  program: string;
  /** "immutable": nobody can upgrade; "multisig": a Squads vault we know; "key": one wallet; "unknown": another program's account. */
  kind: "immutable" | "multisig" | "key" | "unknown";
  authority: string | null;
  multisig: string | null;
  /** Keys that must sign an upgrade, out of `members`. */
  threshold: number | null;
  members: number | null;
  /** Seconds an approved upgrade waits before it can run. */
  timelockSecs: number | null;
  /** Proposals ever created on the multisig; a rise means something new was proposed. */
  txIndex: number | null;
  /** Slot of the program's last deploy or upgrade. */
  deploySlot: number;
  deployTs: number | null;
};

export type ProgramData = { deploySlot: number; authority: PublicKey | null };

/** Header of an upgradeable program's data account (45 bytes is enough). */
export function decodeProgramData(data: Uint8Array): ProgramData | null {
  const b = Buffer.from(data);
  if (b.length < 13 || b.readUInt32LE(0) !== 3) return null;
  const deploySlot = Number(b.readBigUInt64LE(4));
  if (b[12] !== 1 || b.length < 45) return { deploySlot, authority: null };
  return { deploySlot, authority: new PublicKey(b.subarray(13, 45)) };
}

export type MultisigHead = { threshold: number; timelockSecs: number; txIndex: number; members: number };

export function decodeMultisig(data: Uint8Array): MultisigHead | null {
  const b = Buffer.from(data);
  if (b.length < 8 + 64 + 22 + 1 || !b.subarray(0, 8).equals(MULTISIG_DISC)) return null;
  let o = 8 + 32 + 32;
  const threshold = b.readUInt16LE(o);
  const timelockSecs = b.readUInt32LE(o + 2);
  const txIndex = Number(b.readBigUInt64LE(o + 6));
  o += 2 + 4 + 8 + 8;
  o += b[o] === 1 ? 33 : 1; // rent collector
  o += 1; // bump
  if (b.length < o + 4) return null;
  return { threshold, timelockSecs, txIndex, members: b.readUInt32LE(o) };
}

export const programDataAddress = (program: PublicKey) =>
  PublicKey.findProgramAddressSync([program.toBuffer()], LOADER)[0];

export const squadsVault = (multisig: PublicKey, index = 0) =>
  PublicKey.findProgramAddressSync(
    [Buffer.from("multisig"), multisig.toBuffer(), Buffer.from("vault"), Buffer.from([index])],
    SQUADS_V4,
  )[0];

/** Reads who controls `program`; `multisig` is the Squads multisig expected to hold it. */
export async function readVenueControl(
  conn: Connection,
  program: string,
  multisig: string | null,
): Promise<VenueControl> {
  const pda = programDataAddress(new PublicKey(program));
  const ms = multisig ? new PublicKey(multisig) : null;
  const [pdInfo, msInfo] = await Promise.all([
    conn.getAccountInfo(pda, { dataSlice: { offset: 0, length: 45 } }),
    ms ? conn.getAccountInfo(ms) : null,
  ]);
  const pd = pdInfo ? decodeProgramData(pdInfo.data) : null;
  if (!pd) throw new Error(`no program data for ${program}`);
  const head = msInfo?.owner.equals(SQUADS_V4) ? decodeMultisig(msInfo.data) : null;
  const deployTs = await conn.getBlockTime(pd.deploySlot).catch(() => null);
  const base = {
    program,
    authority: pd.authority?.toBase58() ?? null,
    multisig: null,
    threshold: null,
    members: null,
    timelockSecs: null,
    txIndex: null,
    deploySlot: pd.deploySlot,
    deployTs,
  };
  if (!pd.authority) return { ...base, kind: "immutable" };
  if (ms && head && squadsVault(ms).equals(pd.authority)) {
    return { ...base, kind: "multisig", multisig: ms.toBase58(), ...head };
  }
  return { ...base, kind: PublicKey.isOnCurve(pd.authority.toBytes()) ? "key" : "unknown" };
}

/** World's program and the multisig expected to control it. */
export const readWorldControl = (conn: Connection) =>
  readVenueControl(conn, venues.worldProgram, venues.worldMultisig);

/**
 * Why `now` gives a follower less protection than `base`, one reason each; empty when it does
 * not. Any upgrade, a new proposal, a new authority, fewer signers or a shorter delay counts.
 */
export function venueWeaker(base: VenueControl, now: VenueControl): string[] {
  const why: string[] = [];
  if (base.kind === "immutable") return now.kind === "immutable" ? [] : ["the program became upgradeable"];
  if (now.authority !== base.authority) why.push("the upgrade authority changed");
  if (now.deploySlot !== base.deploySlot) why.push("the program was upgraded");
  if ((now.threshold ?? 0) < (base.threshold ?? 0)) why.push("fewer keys must sign an upgrade");
  if ((now.timelockSecs ?? 0) < (base.timelockSecs ?? 0)) why.push("the upgrade delay got shorter");
  if ((now.txIndex ?? 0) > (base.txIndex ?? 0)) why.push("a new multisig proposal was created");
  return why;
}
