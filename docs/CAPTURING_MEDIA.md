# Capturing Screenshots and GIFs

Notes for regenerating the media in this repo. macOS commands; adapt as needed.

## What's here

| File | What it shows | Used in |
|---|---|---|
| `web-app.png` | Standalone web app, signed in, seat map | README |
| `chat-widget.png` | Seat map widget inside the chat client | README |
| `demo-web.gif` | Reserve → confirm → confetti | README |
| `demo-tests.gif` | The 4 tests running | README / TESTS.md |

## One-time tooling

```bash
brew install ffmpeg gifski asciinema agg
```

- `ffmpeg` + `gifski` — video → high-quality GIF
- `asciinema` + `agg` — terminal recording → GIF (crisper and far smaller
  than screen-recording a terminal)

## Screenshots

**Web app** — start the app, sign in, then `Cmd+Shift+4`, `Space`, click the
window. Saves to Desktop; move into `docs/`.

Keep the browser at a sane width (~1280px) so the README image isn't a
letterbox.

**Chat widget** — connect the MCP server to your chat client, ask *"Show me
the seat map"*, screenshot the rendered widget. Crop to the widget itself —
the surrounding chat UI is noise, and cropping keeps your conversation out of
a public repo.

## GIF of the web app flow

1. Record: QuickTime → File → **New Screen Recording** → select just the
   browser window. Keep it **under ~15s** — reserve, confirm, confetti, stop.
2. Convert:

```bash
ffmpeg -i ~/Desktop/demo.mov -vf "fps=12,scale=900:-1" -f yuv4mpegpipe - \
  | gifski -o docs/demo-web.gif -
```

`fps=12` and `scale=900` keep it readable and small. Aim for **under 10 MB** —
GitHub renders inline GIFs but a large one makes the README crawl.

## GIF of the tests

Don't screen-record a terminal. Record the *text*:

```bash
asciinema rec docs/demo-tests.cast -c "./backend/run_tests.sh -v"
agg docs/demo-tests.cast docs/demo-tests.gif
```

Sharp at any size, and a fraction of the bytes of a video.

To also show a test **failing** (much more convincing than only green — see
the end of [TESTS.md](../TESTS.md)), break a guard first, record, then
restore it.

## Embedding

```markdown
![Web app](docs/web-app.png)
![Reserve and confirm](docs/demo-web.gif)
```

Paths are relative to the repo root.

## Keeping the repo small

Commit images/GIFs only if they're small — a few MB total is fine, tens of MB
is not. For a longer narrated video, don't commit it: drag the `.mp4` into a
GitHub **issue or PR comment**, which uploads it to GitHub's CDN and returns
an embeddable link you can paste into the README. Releases work too.

Check before committing:

```bash
du -sh docs/
```
