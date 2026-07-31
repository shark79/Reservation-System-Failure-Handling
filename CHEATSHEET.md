# Reservation System with Failure Handling — What This Project Is

**One line:** A seat-booking app that survives the bugs that take down real booking systems — and you can talk to it directly through Claude, not just click through a website.

## The problem

Every ticket/seat/appointment booking system eventually hits the same handful of bugs. Most systems get away with ignoring them until it's expensive:

1. **Two people buy the same seat at the same moment.** Both requests land at basically the same time. Without careful handling, either both succeed (overbooked seat, angry customer) or the system just gets lucky.
2. **A payment gets charged twice.** A customer's confirm button is slow, they click it again, or their app silently retries after a network hiccup. Naive systems charge the card once per click.
3. **The app crashes between charging the card and sending the confirmation email.** Now support has an angry customer who paid but has no proof, no ticket, and no idea if it worked.
4. **Someone tries to confirm a seat they don't actually hold.** A bug, a stale link, or a bad actor tries to finalize a booking for a seat someone else reserved.

## What this project proves

All four of those are handled correctly — not patched over, not "mostly fine," actually correct — and there are automated tests proving it:

| Bug | What the system does instead |
|---|---|
| Two buyers, one seat | Exactly one of them wins. Guaranteed, not "probably." |
| Retried payment (same request sent twice) | Charged once. The second attempt just returns the same result instead of charging again. |
| Crash between charging and emailing | On restart, the system remembers it already charged the card and picks up exactly where it left off — it does not charge again, and it still sends the email. |
| Confirming a seat you don't hold | Rejected cleanly, with a clear error — never silently succeeds. |

These aren't hypothetical — every one of them is a real test in the codebase that actually reserves seats, actually races two requests against each other, actually simulates a crash mid-payment, and checks the end state is correct.

## How you can try it

**As a website:** open it in a browser, pick a seat, book it, watch the confirmation flow (with animations) happen in real time against the real backend — no mock data.

**As a chat app in Claude:** this is the part most booking demos don't have. The same booking system is exposed as tools Claude can call directly — "reserve seat 3 for me," "confirm my booking," "show me the seat map" — and that last one pops open the *actual visual seat map, as a real interactive widget, inside the Claude conversation itself*. Not a text description of a seat map — the real UI, embedded in chat.

## The tech, in plain terms

- **Backend:** built on [Reboot](https://reboot.dev), a framework whose whole job is making the "two requests at once" and "resume after a crash" problems above actually go away by design, instead of being hand-rolled with locks and retry tables.
- **Frontend:** React + Tailwind, custom-designed (stadium seat map, live status, booking animations).
- **Chat integration:** the Model Context Protocol (MCP) — the same open standard Claude, ChatGPT, and other AI tools use to connect to external apps.
- **Tests:** 4 automated tests, each one proving a specific failure mode is actually handled, not just "seems to work."

## Where to look

- Code: `https://github.com/shark79/Reservation-System-Failure-Handling`
- The 4 tests: `backend/tests/booking_test.py`
- The seat-map chat widget: `frontend/mcp/seat-map/`
- The core booking logic: `backend/src/booking_servicer.py`

## Why this is on my portfolio

It's a small project on purpose — small enough to read end-to-end in one sitting, but built around the exact failure modes that make booking/payment systems hard in production. It's meant to show the difference between "a CRUD app that books seats" and "a system that's actually correct under concurrency and failure," plus a working example of building an AI-native (MCP) interface on top of real backend logic, not just a chatbot wrapper.
