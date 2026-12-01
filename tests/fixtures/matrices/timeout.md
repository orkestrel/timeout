# Timeout

What observable lifecycle state, expiry status, and signal identity result from `Timeout` operations across initial, armed, expired, and parent-aborted states.

## Reading

- Every row matches when all non-blank condition cells hold for the evaluated subject.
- Blank condition cells impose no constraint on that column.
- Every active row concludes `to`, `expired`, and `signal` (`yes`/`no` for `expired`, `kept`/`fresh`/`aborted` for `signal`).
- All active rows carry `state` as `holds` with an empty `today` column.

## Axes

| column        | part      | from                                                                  |
| ------------- | --------- | --------------------------------------------------------------------- |
| from          | condition | Current observable `Timeout` lifecycle state                          |
| event         | condition | Invoked operation or observed signal event                            |
| parentAborted | condition | Whether the linked parent `AbortSignal` has aborted before the event  |
| zeroMs        | condition | Whether the deadline duration `ms` equals `0`                         |
| to            | outcome   | Resulting observable `Timeout` lifecycle state                        |
| expired       | outcome   | Whether `timeout.expired` holds after the event (`yes` or `no`)       |
| signal        | outcome   | Whether `timeout.signal` was `kept`, replaced (`fresh`), or `aborted` |

## Transitions

| id         | from           | event       | parentAborted | zeroMs | to             | expired | signal  | why                                                                                       | state | today |
| ---------- | -------------- | ----------- | ------------- | ------ | -------------- | ------- | ------- | ----------------------------------------------------------------------------------------- | ----- | ----- |
| timeout-1  | idle           | start       | false         |        | armed          | no      | kept    | Starting from idle with an unaborted parent arms the deadline and keeps the signal.       | holds |       |
| timeout-2  | idle           | start       | true          |        | parent-aborted | no      | kept    | Starting from idle with an aborted parent enters parent-aborted inertly.                  | holds |       |
| timeout-3  | idle           | clear       | false         |        | idle           | no      | kept    | Clearing while idle with an unaborted parent keeps idle and the non-aborted signal.       | holds |       |
| timeout-4  | idle           | clear       | true          |        | parent-aborted | no      | kept    | Clearing from idle with an aborted parent remains inert in parent-aborted.                | holds |       |
| timeout-5  | idle           | expire      |               |        | idle           | no      | kept    | Expire cannot fire while idle because no deadline timer is armed.                         | holds |       |
| timeout-6  | idle           | parentAbort |               |        | parent-aborted | no      | kept    | A parent abort while idle moves the handle to parent-aborted without aborting the signal. | holds |       |
| timeout-7  | armed          | start       |               |        | armed          | no      | kept    | Starting while armed replaces the pending deadline and keeps the signal.                  | holds |       |
| timeout-8  | armed          | clear       |               |        | idle           | no      | kept    | Clearing while armed cancels the pending deadline without aborting the signal.            | holds |       |
| timeout-9  | armed          | expire      |               | true   | expired        | yes     | aborted | A zero millisecond armed deadline expires on the next turn and aborts its signal.         | holds |       |
| timeout-10 | armed          | expire      |               | false  | expired        | yes     | aborted | A positive armed deadline expires after its delay and aborts its signal.                  | holds |       |
| timeout-11 | armed          | parentAbort |               |        | parent-aborted | no      | kept    | A parent abort while armed cancels the timer without aborting the timeout signal.         | holds |       |
| timeout-12 | expired        | start       | false         |        | armed          | no      | fresh   | Starting after expiry with an unaborted parent swaps a fresh signal and arms a deadline.  | holds |       |
| timeout-13 | expired        | start       | true          |        | expired        | yes     | kept    | Starting after expiry with an aborted parent returns early and preserves expiry.          | holds |       |
| timeout-14 | expired        | clear       | false         |        | idle           | no      | fresh   | Clearing after expiry with an unaborted parent swaps a fresh non-aborted signal to idle.  | holds |       |
| timeout-15 | expired        | clear       | true          |        | parent-aborted | no      | fresh   | Clearing after expiry with an aborted parent swaps a fresh signal into parent-aborted.    | holds |       |
| timeout-16 | expired        | expire      |               |        | expired        | yes     | kept    | An already expired timeout stays expired with its aborted signal kept.                    | holds |       |
| timeout-17 | expired        | parentAbort |               |        | expired        | yes     | kept    | A parent abort after expiry leaves the completed expiry intact.                           | holds |       |
| timeout-18 | parent-aborted | start       |               |        | parent-aborted | no      | kept    | Starting in parent-aborted is inert and keeps the non-aborted signal.                     | holds |       |
| timeout-19 | parent-aborted | clear       |               |        | parent-aborted | no      | kept    | Clearing in parent-aborted is a no-op and keeps the non-aborted signal.                   | holds |       |
| timeout-20 | parent-aborted | expire      |               |        | parent-aborted | no      | kept    | Expire cannot fire in parent-aborted because no timer is armed.                           | holds |       |
| timeout-21 | parent-aborted | parentAbort |               |        | parent-aborted | no      | kept    | Repeating parent abort in parent-aborted remains idempotent.                              | holds |       |
