import gateways
from seat_reservation.v1.booking import SeatNotReservedByCallerError
from seat_reservation.v1.booking_rbt import Booking, Seat
from reboot.aio.auth.authorizers import allow_if, has_verified_token, is_app_internal
from reboot.aio.contexts import ReaderContext, WorkflowContext, WriterContext
from reboot.aio.workflows import at_least_once


class BookingServicer(Booking.Servicer):

    def authorizer(self):
        # `run` is scheduled by `confirm` on the same actor and so
        # runs app-internally, with no bearer token — see
        # auth-built-in-predicates.md, "Self-Scheduled Workflows Need
        # is_app_internal". `confirm`/`get_status` need an
        # authenticated caller. Ownership (does this user hold the
        # seat) is a business-logic check inside `confirm`, not an
        # authorizer concern.
        return allow_if(any=[has_verified_token, is_app_internal])

    async def confirm(
        self,
        context: WriterContext,
        request: Booking.ConfirmRequest,
    ) -> Booking.ConfirmResponse:
        if context.constructor:
            # First time this idempotency key (= this actor's ID) has
            # been seen: validate ownership, seed state, and schedule
            # the charge/mark-sold/email workflow exactly once. A
            # retry with the same key skips straight to the `return`
            # below without touching any of this — so it can neither
            # re-validate against seat state that may have already
            # moved on, nor schedule a second workflow run.
            assert context.auth is not None and context.auth.user_id is not None
            seat = Seat.ref(request.seat_id)
            status = await seat.get_status(context)
            if (
                status.status != "RESERVED"
                or status.held_by != context.auth.user_id
            ):
                raise Booking.ConfirmAborted(
                    SeatNotReservedByCallerError(
                        reason=(
                            f"seat {request.seat_id} is not reserved by "
                            "the calling user"
                        ),
                    )
                )
            self.state.seat_id = request.seat_id
            self.state.user_id = context.auth.user_id
            self.state.status = "PENDING"
            await self.ref().schedule().run(context)

        return Booking.ConfirmResponse(
            booking_id=self.ref().state_id,
            seat_id=self.state.seat_id,
            status=self.state.status,
            failure_reason=self.state.failure_reason,
        )

    async def get_status(
        self,
        context: ReaderContext,
    ) -> Booking.GetStatusResponse:
        return Booking.GetStatusResponse(
            booking_id=self.ref().state_id,
            seat_id=self.state.seat_id,
            status=self.state.status,
            failure_reason=self.state.failure_reason,
        )

    @classmethod
    async def run(
        cls,
        context: WorkflowContext,
    ) -> None:
        booking = await Booking.ref().read(context)

        async def do_charge() -> None:
            await gateways.charge(
                user_id=booking.user_id,
                seat_id=booking.seat_id,
            )

        await at_least_once("Charge payment", context, do_charge)

        # Test-only: lets a test force the crash-recovery scenario
        # (REQUIREMENTS.md Test 3) between the charge and the
        # mark-sold/email steps. A no-op in normal operation. Because
        # this raises an *undeclared* exception, the workflow retries
        # from its last checkpoint — the charge above is already
        # memoized by `at_least_once` and will not run again.
        gateways.maybe_crash_after_charge()

        await Seat.ref(booking.seat_id).per_workflow(
            "Mark seat sold",
        ).mark_sold(context)

        async def mark_confirmed(state):
            state.status = "CONFIRMED"

        await Booking.ref().per_workflow(
            "Mark booking confirmed",
        ).write(context, mark_confirmed)

        async def do_send_email() -> None:
            await gateways.send_confirmation_email(
                user_id=booking.user_id,
                seat_id=booking.seat_id,
            )

        await at_least_once("Send confirmation email", context, do_send_email)
