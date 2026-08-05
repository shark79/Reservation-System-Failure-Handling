import asyncio
import logging
import os

from booking_servicer import BookingServicer
from example_prompts import example_prompts
from seat_reservation.v1.booking_rbt import Seat, User
from reboot.aio.applications import Application
from reboot.aio.auth.oauth_providers import Development, OAuthProviderByEnvironment
from reboot.aio.external import InitializeContext
from seat_servicer import SeatServicer

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)

NUM_SEATS = 10

# Origins allowed to call this backend from a browser, comma-separated.
#
# Only needed for the in-chat seat-map widget. That widget runs inside the
# chat host's sandboxed iframe, whose origin (e.g. a
# `https://<hash>.claudemcpcontent.com` subdomain) is NOT same-origin with
# this backend — so every browser-side mutation it makes (reserve, confirm)
# is a real cross-origin request. `allowed_origins` is exact-match only (no
# wildcards; see `reboot.aio.applications.Application`), and the hash is
# per-installation, so this cannot be hardcoded — each person running this
# has a different one.
#
# Symptom when unset: the widget renders and reads live seat data fine, but
# "Reserve Seat" spins forever. The browser's CORS preflight is rejected
# before it reaches this server. The AI's own tool calls still work, because
# those go server-to-server through the chat host's proxy, never the browser.
#
# To find yours: open the widget, DevTools → Network → the failing
# `OPTIONS .../__/reboot/rpc/...` request → Request Headers → `Origin`.
# Then put it in `.env` (see `.env.example`):
#     MCP_WIDGET_ORIGINS=https://<your-hash>.claudemcpcontent.com
#
# Unset is fine for the standalone web app: `rbt dev run` allows
# `http://localhost(:*)` automatically.
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get("MCP_WIDGET_ORIGINS", "").split(",")
    if origin.strip()
]


class UserServicer(User.Servicer):
    # No app-specific methods. The framework's default authorizer
    # (state_id_is_user_id + is_app_internal) applies.
    pass


async def initialize(context: InitializeContext) -> None:
    # Idempotent: each seat is a distinct actor id, and `Seat.create`
    # is a no-op on an actor that already exists, so this is safe to
    # run on every application start.
    for i in range(1, NUM_SEATS + 1):
        await Seat.create(context, f"seat-{i}")


async def main() -> None:
    application = Application(
        title="Reservation System with Failure Handling",
        description=(
            "Book a seat for the Northgate vs Ironvale championship final, "
            "and watch Reboot survive the classic booking-system bugs: "
            "two buyers racing one seat, a retried charge, and a crash "
            "between payment and confirmation email."
        ),
        servicers=[UserServicer, SeatServicer, BookingServicer],
        initialize=initialize,
        # `Development()` in dev: a real OAuth provider with a fake
        # account picker, no external IdP, stable `dev-{hash}` user
        # ids. `prod=None` fails fast if `rbt serve` is ever run
        # without a real provider chosen first — see
        # servicer-authorizer.md.
        oauth=OAuthProviderByEnvironment(dev=Development(), prod=None),
        # See ALLOWED_ORIGINS above. Empty list = same-origin only, which
        # is correct for the standalone web app (dev mode auto-allows
        # localhost); set MCP_WIDGET_ORIGINS to use the in-chat widget.
        allowed_origins=ALLOWED_ORIGINS,
        example_prompts=example_prompts,
    )
    await application.run()


if __name__ == "__main__":
    asyncio.run(main())
