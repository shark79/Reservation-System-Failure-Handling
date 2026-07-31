from seat_reservation.v1.booking import SeatAlreadyReservedError
from seat_reservation.v1.booking_rbt import Seat
from reboot.aio.auth.authorizers import allow_if, has_verified_token, is_app_internal
from reboot.aio.contexts import ReaderContext, WriterContext


class SeatServicer(Seat.Servicer):

    def authorizer(self):
        # Any signed-in demo user may view/reserve a seat. `mark_sold`
        # is called only from Booking's workflow, which runs
        # app-internally (no bearer token) — see
        # auth-built-in-predicates.md, "Self-Scheduled Workflows Need
        # is_app_internal". One authorizer per Servicer, so both
        # conditions are combined here rather than split per method.
        return allow_if(any=[has_verified_token, is_app_internal])

    async def create(
        self,
        context: WriterContext,
    ) -> None:
        if context.constructor:
            self.state.status = "AVAILABLE"

    async def get_status(
        self,
        context: ReaderContext,
    ) -> Seat.GetStatusResponse:
        return Seat.GetStatusResponse(
            status=self.state.status,
            held_by=self.state.held_by,
        )

    async def reserve(
        self,
        context: WriterContext,
    ) -> Seat.ReserveResponse:
        if self.state.status != "AVAILABLE":
            raise Seat.ReserveAborted(
                SeatAlreadyReservedError(
                    status=self.state.status,
                    held_by=self.state.held_by,
                )
            )
        self.state.status = "RESERVED"
        assert context.auth is not None and context.auth.user_id is not None
        self.state.held_by = context.auth.user_id
        return Seat.ReserveResponse(
            status=self.state.status,
            held_by=self.state.held_by,
        )

    async def mark_sold(
        self,
        context: WriterContext,
    ) -> None:
        self.state.status = "SOLD"
