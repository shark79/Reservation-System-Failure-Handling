# Reservation System with Failure Handling

A seat-reservation demo built on [Reboot](https://reboot.dev) that
deliberately reproduces — and survives — four classic production bugs in
booking systems. Every one has an automated test that proves it.

Two ways to use it: a **standalone web app**, and an **interactive seat-map
widget that renders inside an AI chat client** (Claude or any MCP host) —
same backend, same live state.

![Web app](docs/web-app.png)

## The bugs it survives

| Failure | What this system does instead |
|---|---|
| Two buyers race for the same seat | Exactly one wins — guaranteed, not "usually" |
| A retried confirmation double-charges | Charged once; the retry returns the same result |
| Crash between charging the card and sending the email | Resumes from the charge, finishes exactly once — no double charge, no lost email |
| Someone confirms a seat they don't hold | Rejected cleanly with a typed error |

Details, and how to demo each one: **[TESTS.md](TESTS.md)**.

Reboot's durable actors, serialized writers, and workflow checkpoints give
these by construction — no hand-rolled locks, dedup tables, or retry queues.

> The matchup ("Northgate vs Ironvale") is fictional. This is a synthetic
> scenario built to exercise the failure modes above, not a real product.

## Requirements

- **macOS or Linux**
- **[uv](https://docs.astral.sh/uv/)** — installs Python + backend deps
- **Node.js 18+** — frontend
- **Docker** — used *only* by the test suite (Reboot's test harness runs
  Envoy in a container). Not needed to run the app.

## Quick start

```bash
git clone https://github.com/shark79/Reservation-System-Failure-Handling.git
cd Reservation-System-Failure-Handling

cp .env.example .env      # an empty .env is fine for the web app

uv sync --group dev       # backend deps
uv run rbt generate       # generate typed clients (backend/api, frontend/api)

cd frontend && npm install && cd ..
```

Then, in two terminals:

```bash
# terminal 1 — backend
uv run rbt dev run --no-chaos

# terminal 2 — frontend
cd frontend && npm run dev
```

Open **http://localhost:9991/__/frontend/web/** and sign in (a dev account
picker — pick any identity; no real login).

> The backend serves the frontend through its own port, so use `:9991`, not
> Vite's `:4444`.

## Running the tests

```bash
./backend/run_tests.sh -v
```

Expect `4 passed`. Docker must be running. Each test spins up a real Reboot
backend in-process — real actor concurrency, real workflow checkpointing, no
mocks of the framework.

**[TESTS.md](TESTS.md)** explains what each test proves and how to walk
through it in a demo.

## Using it inside an AI chat client (optional)

The same backend exposes MCP tools plus an interactive seat-map widget.

1. Start the backend, then open **http://localhost:9991** — a setup wizard
   walks through connecting a chat client and shows your MCP URL.
2. The wizard starts a tunnel so the chat client can reach your machine.
3. Add the printed `.../mcp` URL as a custom connector in your chat client.
4. Try: *"Show me the seat map for the Northgate vs Ironvale final."*

<!-- Add docs/chat-widget.png once captured, then uncomment:
![Chat widget](docs/chat-widget.png)
See docs/CAPTURING_MEDIA.md -->


### Making the widget's buttons work

Tool calls and the seat map work immediately. But **Reserve / Confirm inside
the widget need one extra step**, because those are browser-side calls from
the chat host's sandboxed iframe — a different origin than your backend.

Symptom if you skip it: the map renders and shows live data, but "Reserve
Seat" spins forever.

Find your origin and allow-list it:

1. Open the widget in your chat client.
2. DevTools → **Network** → find the failing `OPTIONS .../__/reboot/rpc/...`
3. **Request Headers → `Origin`** → copy the whole value.
4. Put it in `.env` and restart the backend:

```bash
MCP_WIDGET_ORIGINS=https://<your-hash>.claudemcpcontent.com
```

Exact-match only — no wildcards — and the hash differs per installation,
which is why it can't ship as a default.

## Troubleshooting

**`Address already in use` / `Failed to open rocksdb ... LOCK`**
A previous run left processes behind. `rbt dev run` spawns workers that
outlive a Ctrl-C on the parent:
```bash
pkill -f "rbt dev run"; pkill -f "backend/src/main.py"; pkill -f envoy
```

**Tests hang forever**
Docker isn't running, or your Docker VM can't see the host temp dir.
`backend/run_tests.sh` already redirects `TMPDIR` into the project to fix
the common Colima case — run tests through that script, not bare `pytest`.

**Frontend loads but shows no data**
Check you're on `:9991/__/frontend/web/`, not Vite's `:4444` directly.

**Widget renders but Reserve/Confirm spin forever**
`MCP_WIDGET_ORIGINS` — see above.

## Layout

```
api/seat_reservation/v1/booking.py   API definition (source of truth for codegen)
backend/src/
  main.py                            app entry, seat setup, CORS config
  seat_servicer.py                   reserve / status
  booking_servicer.py                confirm + the durable charge→sell→email workflow
  gateways.py                        stub payment/email + test failure injection
backend/tests/booking_test.py        the 4 tests
frontend/web/                        standalone React SPA
frontend/mcp/seat-map/               the in-chat widget
```

`backend/api/` and `frontend/api/` are generated by `rbt generate` — not in
git, recreated on setup.
