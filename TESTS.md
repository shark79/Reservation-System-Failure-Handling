# The Four Tests — What Each One Proves

```bash
./backend/run_tests.sh -v
```

```
tests/booking_test.py::test_a_different_user_cannot_confirm_a_reservation_they_do_not_hold PASSED
tests/booking_test.py::test_crash_between_charge_and_email_still_completes_exactly_once      PASSED
tests/booking_test.py::test_retry_confirm_with_same_idempotency_key_charges_once             PASSED
tests/booking_test.py::test_two_buyers_race_for_one_seat                                     PASSED
======================== 4 passed in ~12s ========================
```

These aren't unit tests against mocks. Each spins up a **real Reboot backend
in-process** — real actor scheduling, real workflow checkpointing, real
retry semantics. The framework is exercised, not stubbed.

Each section below is written so you can narrate it: the bug, the code that
prevents it, and what would happen without it.

---

## 1. Two buyers race for one seat

**The bug.** Two people click the last seat at the same instant. Naive
systems read "AVAILABLE" in both requests before either writes, and sell it
twice.

**The test.** Fires both reservations *concurrently* — not sequentially:

```python
results = await asyncio.gather(
    Seat.ref("seat-1").reserve(alice),
    Seat.ref("seat-1").reserve(bob),
    return_exceptions=True,
)
assert len(successes) == 1
assert len(failures) == 1

# The real invariant — not just "one call raised":
status = await Seat.ref("seat-1").get_status(alice)
assert status.status == "RESERVED"
assert status.held_by in ("alice", "bob")
```

**Why it holds.** `reserve` is a Reboot **Writer** on the `Seat` actor.
Writers on one actor are **serialized by the framework** — one runs to
completion before the next begins. So the check-then-write is atomic:

```python
async def reserve(self, context: WriterContext) -> Seat.ReserveResponse:
    if self.state.status != "AVAILABLE":
        raise Seat.ReserveAborted(SeatAlreadyReservedError(...))
    self.state.status = "RESERVED"
    self.state.held_by = context.auth.user_id
```

**The point to make:** there is no lock, no transaction, no `SELECT ... FOR
UPDATE`. One actor per seat + serialized writers means the race cannot be
expressed. The loser gets a *typed* error, not a corrupt seat.

---

## 2. A retry must not double-charge

**The bug.** Confirm is slow, the response is lost, the client retries — and
the card is charged twice.

**The test.** Calls `confirm` **twice with the same booking ID**, then
asserts the gateway counters:

```python
booking_id = f"booking-{self.id()}"
first  = await Booking.ref(booking_id).confirm(alice, seat_id="seat-2", ...)
second = await Booking.ref(booking_id).confirm(alice, seat_id="seat-2", ...)

assert first.booking_id == second.booking_id

await self._wait_for_email_sent()
assert gateways.charge_count == 1     # ← not 2
assert gateways.email_count == 1
```

**Why it holds.** The booking's **actor ID is the idempotency key**. Both
calls address the same actor, and only the first is a constructor:

```python
async def confirm(self, context: WriterContext, request) -> ...:
    if context.constructor:          # ← true only on the first-ever call
        ...validate ownership...
        self.state.status = "PENDING"
        await self.ref().schedule().run(context)   # workflow scheduled ONCE

    return Booking.ConfirmResponse(...)   # retry lands straight here
```

The retry skips validation *and* scheduling — so it can't start a second
charge workflow, and can't re-validate against seat state that has since
moved to SOLD.

**Design note worth mentioning:** `confirm` is a plain `Writer`, deliberately
*not* a `factory=True` constructor. Reboot's constructor entrypoint rejects a
second call with `StateAlreadyConstructed` — which would break the very
retry this is meant to survive. Calling it uniformly via
`Booking.ref(id).confirm(...)` means the retry has the identical call shape
as the original; the client never needs to know whether its first attempt
landed.

---

## 3. Crash between charging and emailing

**The strongest one.** The customer's card is charged, then the process dies
before the confirmation email. They've paid and have nothing.

**The test.** Arms a real failure injection *between* those two steps:

```python
gateways.arm_crash_after_charge()

await Booking.ref(booking_id).confirm(alice, seat_id="seat-5", ...)

final = await self._wait_for_terminal_status(alice, booking_id)
assert final.status == "CONFIRMED"          # recovered on its own

seat_status = await Seat.ref("seat-5").get_status(alice)
assert seat_status.status == "SOLD"

await self._wait_for_email_sent()
assert gateways.charge_count == 1    # ← charged ONCE across the crash
assert gateways.email_count == 1     # ← emailed ONCE
```

**Why it holds.** The workflow's steps are individually checkpointed:

```python
await at_least_once("Charge payment", context, do_charge)

gateways.maybe_crash_after_charge()   # 💥 injected failure lands here

await Seat.ref(booking.seat_id).per_workflow("Mark seat sold").mark_sold(context)
await Booking.ref().per_workflow("Mark booking confirmed").write(context, mark_confirmed)
await at_least_once("Send confirmation email", context, do_send_email)
```

The crash raises an *undeclared* exception, so Reboot retries the workflow
from its last checkpoint. `at_least_once("Charge payment", ...)` has already
**memoized** that step — on replay it is skipped, not re-executed. The
workflow resumes at mark-sold and runs to completion.

**The point to make:** the recovery is the framework's, not the app's. There
is no retry queue, no reconciliation job, no "did we already charge?" flag in
the database. The step's name (`"Charge payment"`) *is* the dedup key.

---

## 4. You can't confirm a seat you don't hold

**The bug.** A stale link, a guessed ID, or a bug lets someone finalize
another person's reservation.

**The test.** Alice reserves; Mallory tries to confirm:

```python
await Seat.ref("seat-4").reserve(alice)

with self.assertRaises(Booking.ConfirmAborted) as caught:
    await Booking.ref(...).confirm(mallory, seat_id="seat-4", payment_token="tok")

assert isinstance(caught.exception.error, SeatNotReservedByCallerError)
```

**Why it holds.** Ownership is checked against the caller's *authenticated*
identity, not anything they supplied:

```python
status = await Seat.ref(request.seat_id).get_status(context)
if status.status != "RESERVED" or status.held_by != context.auth.user_id:
    raise Booking.ConfirmAborted(SeatNotReservedByCallerError(...))
```

`context.auth.user_id` comes from the verified token — a client can't forge
it. The failure is a **declared, typed error**, so callers handle it
explicitly instead of parsing a string.

---

## Notes for demoing

**Why `effect_validation=EffectValidation.DISABLED` in two tests.** Reboot's
dev mode deliberately *re-runs* writer/workflow bodies to check they're safe
to re-execute. That's a useful safety net, but it inflates a raw call counter
like `gateways.charge_count` for a reason unrelated to real recovery. The
invariant under test is exactly-once *effects*; the counter is a convenient
probe, so effect validation is disabled where it would distort it.

**Why the email is polled, not awaited.** The workflow marks the booking
CONFIRMED *before* sending the email, so the user sees confirmation
immediately. `status == "CONFIRMED"` therefore races ahead of the email
step — the tests bound-poll `gateways.email_count` instead.

**Seeing it fail.** To show the tests actually bite, break something and
re-run — e.g. in `seat_servicer.py`, delete the guard:

```python
async def reserve(self, context: WriterContext) -> Seat.ReserveResponse:
    # if self.state.status != "AVAILABLE":       # ← comment out
    #     raise Seat.ReserveAborted(...)
    self.state.status = "RESERVED"
```

`test_two_buyers_race_for_one_seat` now fails: both reservations succeed,
`len(successes) == 2`. Restore the guard and it passes again. Same trick
works for test 4 (drop the `held_by` check) — a much more convincing demo
than only ever showing green.
