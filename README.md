# Reservation System with Failure Handling

A seat-reservation demo built on [Reboot](https://reboot.dev) that
deliberately reproduces — and survives — three classic production bugs
in booking systems:

1. **Two buyers race for the same seat.** Only one wins; the seat's
   durable state proves it, not just "one request returned an error."
2. **A retried confirmation double-charges.** A client that resends a
   `confirm` call after a dropped response (same idempotency key) must
   not charge or email the customer twice.
3. **A crash between charging the card and sending the confirmation
   email.** The system must resume from where it left off and finish
   exactly once — no lost charge, no missing email, no duplicate of
   either.

Reboot's durable actors, serialized writers, and workflow checkpoints
handle all three by construction — the app doesn't hand-roll locks,
dedup tables, or retry queues to get there.

The demo scenario: booking a seat for a fictional "Northgate vs
Ironvale" championship final. Any resemblance to real teams, leagues,
or events is coincidental — this is a synthetic scenario built to
exercise the failure modes above, not a real ticketing product.

## What's in here

- **Backend** (`backend/`, API in `api/seat_reservation/v1/booking.py`)
  — a Reboot Python application. `Seat` actors (one per seat) and
  `Booking` actors (one per confirmation attempt, keyed by idempotency
  key) implement reserve → confirm → charge → mark-sold → email as a
  durable workflow.
- **Web app** (`web/`) — a React + Tailwind single-page app: pick a
  seat, reserve it, confirm the booking, watch it fail or succeed in
  real time against the real backend (no mocks).
- **MCP tool surface** — `Seat.get_status`, `Seat.reserve`,
  `Booking.confirm`, and `Booking.get_status` are exposed as MCP
  tools, so the same safe operations the web UI calls can also be
  driven from an MCP-capable chat client (Claude, ChatGPT, MCPJam,
  etc.) against the same backend and the same state.
- **Tests** (`backend/tests/booking_test.py`) — four automated tests,
  one per failure mode plus an authorization check, run against a real
  in-process Reboot backend (no mocked framework internals):
  - `test_two_buyers_race_for_one_seat`
  - `test_a_different_user_cannot_confirm_a_reservation_they_do_not_hold`
  - `test_retry_confirm_with_same_idempotency_key_charges_once`
  - `test_crash_between_charge_and_email_still_completes_exactly_once`

## Running it

```bash
# Backend
uv sync
uv run rbt dev run --no-chaos

# Frontend (separate terminal)
cd web && npm install && npm run dev
```

Open the printed frontend URL (default `http://localhost:5173`) to
use the web app, or point an MCP client at the backend's `/mcp`
endpoint to drive it from a chat interface instead.

## Running the tests

```bash
./backend/run_tests.sh -v
```

All four tests run against a real Reboot backend spun up in-process —
they exercise actual actor concurrency, actual workflow checkpointing,
and actual retry semantics, not mocks of them.
