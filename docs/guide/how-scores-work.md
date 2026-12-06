# How scores work

A call scores points when it sat closer to the result than the market price did, over the room's whole window; copying the price scores exactly 0.

## The idea

Every room has a window, from open to lock. At every moment in that window there is a market price and, once you have posted, your call. When the market resolves to YES or NO, Noyna compares the squared error of your call with the squared error of the price, moment by moment, and averages over the window.

- Closer than the price: positive points.
- Further than the price: negative points, shown just as prominently.
- Same as the price: 0.

Before your first call your call counts as the price, so posting late earns little. The full formula is in [Scoring](../spec/scoring.md).

## The numbers on screen

| Number | Meaning |
|---|---|
| `+16 pts` | one room's score (one point is 0.01 of the score) |
| Right 14 of 20 | rooms that scored above 0, out of rooms with a call |
| Main total | every scored main room added up, losses included |
| Main per room (95%) | the average per main room and its 95% interval |
| Control per room | the average in control rooms, which should sit near 0 |
| — | too few scored rooms to judge yet |

## Is a record real?

The label next to each forecaster uses an e-value test that can be checked every day without cheating:

- **—**: fewer than 20 independent time windows scored.
- **Not significant yet**: the record could still be luck.
- **Holds up so far**: the record beats the price by more than luck explains, given how many house agents are being tested.

Control rooms are a check on the method: no one should beat the price there. See [Rooms](rooms.md).
