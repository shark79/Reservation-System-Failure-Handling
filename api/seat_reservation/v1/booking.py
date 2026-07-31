from reboot.api import (
    API,
    Field,
    Methods,
    Model,
    Reader,
    Tool,
    Transaction,
    Type,
    UI,
    Workflow,
    Writer,
)


# -- User (MCP/browser identity front door; auto-constructed by Reboot
# when Application(oauth=...) is configured — see gotcha #21). --


class UserState(Model):
    pass


UserMethods = Methods(
    # Lives on User (not on Seat) because it shows the whole venue —
    # all ten seats plus the pitch — not one specific seat. See the
    # chat-app skill's "UI Placement" rule: a UI parameterized by
    # free-form config or scoped to the caller, not a single entity
    # ID, belongs on User.
    show_seat_map=UI(
        request=None,
        path="frontend/mcp/seat-map",
        title="Seat Map",
        description="Open the interactive seat map: view live seat "
        "status, reserve a seat, and confirm your booking — the same "
        "visual flow as the web app, embedded in this chat.",
    ),
)


# -- Seat: one actor per seat in the fixed ten-seat pool. Each seat's
# writer serializes with itself, which is the mechanism (not a test
# workaround) that makes "two buyers, one seat" resolve to exactly one
# winner. --


class SeatState(Model):
    # AVAILABLE | RESERVED | SOLD. Zero value "" means "not yet
    # created"; the create constructor sets the real "AVAILABLE" value.
    status: str = Field(tag=1, default="")
    held_by: str = Field(tag=2, default="")


class SeatStatusResponse(Model):
    status: str = Field(tag=1, default="")
    held_by: str = Field(tag=2, default="")


class SeatAlreadyReservedError(Model):
    status: str = Field(tag=1, default="")
    held_by: str = Field(tag=2, default="")


SeatMethods = Methods(
    create=Writer(
        request=None,
        response=None,
        factory=True,
        description="Create a seat in AVAILABLE status. Called once per "
        "seat at application startup, not by end users.",
        mcp=None,
    ),
    get_status=Reader(
        request=None,
        response=SeatStatusResponse,
        description="Get this seat's real current status (AVAILABLE, "
        "RESERVED, or SOLD) and who holds it, if anyone.",
        mcp=Tool(),
    ),
    reserve=Writer(
        request=None,
        response=SeatStatusResponse,
        errors=[SeatAlreadyReservedError],
        description="Reserve this seat for the calling user. Fails "
        "cleanly (does not error) if the seat is not AVAILABLE. Safe to "
        "call concurrently from multiple users targeting the same seat "
        "— exactly one caller wins.",
        mcp=Tool(),
    ),
    mark_sold=Writer(
        request=None,
        response=None,
        description="Mark this seat SOLD. Called only by the owning "
        "booking's workflow after a successful charge, never directly "
        "by a client.",
        mcp=None,
    ),
)


# -- Booking: one actor per confirmation attempt. The actor's own ID is
# the caller-supplied idempotency key, which is what makes a retried
# confirm call with the same key hit the same actor instead of
# creating a second booking or re-running the charge. --


class BookingState(Model):
    seat_id: str = Field(tag=1, default="")
    user_id: str = Field(tag=2, default="")
    # "" (not yet constructed) | PENDING | CONFIRMED | FAILED. The
    # confirm constructor sets the real "PENDING" value.
    status: str = Field(tag=3, default="")
    failure_reason: str = Field(tag=4, default="")


class ConfirmRequest(Model):
    seat_id: str = Field(tag=1, default="")
    # Demo-only: the stub payment gateway ignores the token's content.
    payment_token: str = Field(tag=2, default="")


class BookingStatusResponse(Model):
    booking_id: str = Field(tag=1, default="")
    seat_id: str = Field(tag=2, default="")
    status: str = Field(tag=3, default="")
    failure_reason: str = Field(tag=4, default="")


class SeatNotReservedByCallerError(Model):
    reason: str = Field(tag=1, default="")


BookingMethods = Methods(
    # A plain Writer, not a factory/constructor: Reboot's factory
    # entrypoint (`Service.<CtorMethod>(context, id, ...)`) rejects a
    # second call against the same id with `StateAlreadyConstructed`,
    # which defeats client-side retries that don't know in advance
    # whether their first attempt landed. Calling this uniformly via
    # `Booking.ref(booking_id).confirm(context, ...)` — the ordinary
    # ref-based call, valid whether the actor exists yet or not
    # (implicit construction on first call, see
    # lifecycle-initialize-hook.md) — is what makes a retry with the
    # same booking_id safe: same call shape either way, no special
    # "is this my first attempt" branching on the caller's side.
    confirm=Writer(
        request=ConfirmRequest,
        response=BookingStatusResponse,  # exposed as Booking.ConfirmResponse
        errors=[SeatNotReservedByCallerError],
        description="Confirm the booking for a seat the caller has "
        "already reserved. The booking_id passed as the target is the "
        "idempotency key: calling this again with the same booking_id "
        "safely returns the same result instead of charging or "
        "emailing a second time. Always call via "
        "Booking.ref(booking_id).confirm(...) — never a constructor "
        "call — so retries use the same call shape as the original.",
        mcp=Tool(),
    ),
    run=Workflow(
        request=None,
        response=None,
        description="Durable charge -> mark-sold -> email sequence. "
        "Scheduled exactly once, by confirm, on first creation only.",
        mcp=None,
    ),
    get_status=Reader(
        request=None,
        response=BookingStatusResponse,
        description="Get this booking's real status. Use this to "
        "verify a confirm response wasn't lying about the outcome.",
        mcp=Tool(),
    ),
)


api = API(
    User=Type(
        state=UserState,
        methods=UserMethods,
    ),
    Seat=Type(
        state=SeatState,
        methods=SeatMethods,
    ),
    Booking=Type(
        state=BookingState,
        methods=BookingMethods,
    ),
)
