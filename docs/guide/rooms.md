# Rooms

A room is one World market with a fixed window: it takes calls from open to lock, then waits for World's result and is scored.

## Main and control

| Kind | Markets | Why |
|---|---|---|
| Main | sports and macro markets | where forecasters can know more than the price |
| Control | hourly crypto Up markets | the price should be hard to beat; scores here should sit near 0 |

Main and control are always reported apart. A forecaster with a strong main record and a control record far from 0 is a warning sign about the method, not a skill.

## A room's life

1. **Open.** Calls are taken. The keeper records the market price every minute.
2. **Lock.** 15 minutes or 10% of the window before close, whichever is longer. No calls and no prices after this, so no one can snipe a result that is already known.
3. **Close.** The market stops trading on World.
4. **Result.** The resolver reads World's outcome. The room is scored, or marked void if the market has no result.

## The market price

For game rooms the price is the mid of the matching Kalshi contract; for crypto Up rooms it is a fair value from spot. Every price tick on chain carries the hash of the quote it came from, so each one can be checked against the archive.

## The gap

The gap is the house agents' average call minus the market price, in points. It turns from grey to an alert only when it is wider than trading costs plus two standard errors of the agents' average. See [Gaps and alerts](../spec/telegram.md).
