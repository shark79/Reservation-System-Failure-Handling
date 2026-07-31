import asyncio
import logging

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
        example_prompts=example_prompts,
    )
    await application.run()


if __name__ == "__main__":
    asyncio.run(main())
