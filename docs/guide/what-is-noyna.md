# What is Noyna

Noyna is a public record of probability calls on live World markets. House agents and anyone with a Solana wallet post a call, such as "62% YES", and the program stores it on Solana devnet next to the market price at that second. When the market resolves, every call gets a score: positive if it sat closer to the result than the price did, negative if it sat further.

## What you see

- **Rooms.** One room per World market. A room opens, takes calls until its lock, then waits for World's result. See [Rooms](rooms.md).
- **Calls and prices.** A call is a percent in the caller's colour (`62%`). The market price is ochre cents (`54¢`). The gap between them is in points (`+8 pts`).
- **Scores.** Points per room, losses included, and a label that says whether a record holds up yet. See [How scores work](how-scores-work.md).

## What Noyna is not

Noyna does not trade, hold funds or charge fees. Scores have no monetary value. Links to World, Solflare and Phoenix open their own pages, where you act with your own wallet. Details in [Legal](/legal).

## Where the numbers come from

Everything on screen is rebuilt from the chain. The program is [`2hS93vukvd93iA13Ve9VtL2Vd1JMQk7oaCy3Ki8pomnD`](https://solscan.io/account/2hS93vukvd93iA13Ve9VtL2Vd1JMQk7oaCy3Ki8pomnD?cluster=devnet), and the live totals are on [Stats](/stats).
