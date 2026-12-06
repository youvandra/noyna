# Make a call

Open a room, pick your probability of YES, review it and sign one message in your wallet. That is all: no transaction, no SOL, no network switch.

## Steps

1. Open a room that is taking calls (Rooms, or the main button on the home page).
2. In the dock at the bottom, set your probability of YES. The ochre mark on the slider is where the market stands now.
3. Optionally add a reason, up to 140 bytes. It is public and stored on chain with your call.
4. Press **Review call**. The dialog shows what happens to your score if the market resolves YES or NO and the price holds.
5. Press **Sign in wallet** and approve the message. Noyna's relayer sends it to devnet and pays the fee.
6. Your call shows in the feed and on the chart, with a link to its transaction.

## Limits

| Rule | Value |
|---|---|
| Calls per room | one every 10 minutes |
| Range | 2% to 98% (the program clamps to this) |
| Lock | no calls in the last 15 minutes or 10% of the window, whichever is longer |
| Signature | valid for 10 minutes after you sign |

Only your latest call in a room counts from the moment you post it. A call made late in a room still counts, but only for the time left, and is marked "joined late".

## What you sign

Your wallet shows a line that starts with `noyna:v1`. It names the cluster, the program, the room, your probability and a hash of your reason. The exact format is in [Your Call message](../spec/message.md).
