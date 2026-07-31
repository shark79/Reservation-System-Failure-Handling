#!/bin/bash
# Sets TMPDIR before Python starts — Python's tempfile module caches
# the temp dir globally on first use, and something in pytest's own
# startup reads it before a conftest.py's os.environ assignment can
# take effect, so setting it from inside Python is unreliable. This
# is the one place it's guaranteed to work. See conftest.py for the
# full explanation (colima doesn't share macOS's default TMPDIR with
# its Docker VM, so the test harness's Envoy container can't see its
# bind-mounted config and crashes instantly).
set -e
cd "$(dirname "$0")"
export TMPDIR="$(cd .. && pwd)/.reboot-tmp"
mkdir -p "$TMPDIR"
uv run pytest "$@"
