import asyncio
import unittest

import gateways
from booking_servicer import BookingServicer
from seat_reservation.v1.booking import SeatNotReservedByCallerError
from seat_reservation.v1.booking_rbt import Booking, Seat
from main import UserServicer, initialize
from reboot.aio.applications import Application
from reboot.aio.contexts import EffectValidation
from reboot.aio.tests import Reboot
from seat_servicer import SeatServicer

SERVICERS = [UserServicer, SeatServicer, BookingServicer]


class BookingTest(unittest.IsolatedAsyncioTestCase):

    async def asyncSetUp(self) -> None:
        self.rbt = Reboot()
        await self.rbt.start()
        gateways.reset()

    async def asyncTearDown(self) -> None:
        await self.rbt.stop()

    async def _wait_for_terminal_status(
        self,
        context,
        booking_id: str,
        timeout: float = 10.0,
    ) -> Booking.GetStatusResponse:
        subscription = Booking.ref(booking_id).reactively().get_status(
            context,
        )
        while True:
            response = await asyncio.wait_for(anext(subscription), timeout)
            if response.status in ("CONFIRMED", "FAILED"):
                return response

    async def _wait_for_email_sent(self, timeout: float = 10.0) -> None:
        # The workflow marks the booking CONFIRMED before sending the
        # email (REQUIREMENTS.md's charge -> mark-sold -> confirm ->
        # email order — the user sees confirmation immediately, the
        # email follows). So "status == CONFIRMED" alone races ahead
        # of the email step. `gateways.email_count` isn't Reboot
        # state, so there's no reactive subscription for it — a short
        # bounded poll of this in-process counter is fine in test
        # code (this isn't a workflow body; the "don't busy-wait"
        # rule is about waiting on Reboot state, not this).
        loop = asyncio.get_event_loop()
        deadline = loop.time() + timeout
        while gateways.email_count < 1:
            if loop.time() > deadline:
                self.fail(
                    f"timed out waiting for the confirmation email; "
                    f"email_count={gateways.email_count}"
                )
            await asyncio.sleep(0.05)

    async def test_two_buyers_race_for_one_seat(self) -> None:
        # REQUIREMENTS.md Test 1: exactly one of two simultaneous
        # reservations on the same seat succeeds, and the seat's real
        # durable state reflects the winner — not just "one request
        # returned an error".
        await self.rbt.up(
            Application(servicers=SERVICERS, initialize=initialize),
        )

        alice = await self.rbt.create_external_context_as(
            name=f"alice-{self.id()}", user_id="alice",
        )
        bob = await self.rbt.create_external_context_as(
            name=f"bob-{self.id()}", user_id="bob",
        )

        results = await asyncio.gather(
            Seat.ref("seat-1").reserve(alice),
            Seat.ref("seat-1").reserve(bob),
            return_exceptions=True,
        )

        failures = [r for r in results if isinstance(r, BaseException)]
        successes = [r for r in results if not isinstance(r, BaseException)]
        self.assertEqual(len(successes), 1)
        self.assertEqual(len(failures), 1)
        self.assertIsInstance(failures[0], Seat.ReserveAborted)

        # The invariant, not just "one call raised": the seat is
        # durably held by exactly the winner.
        status = await Seat.ref("seat-1").get_status(alice)
        self.assertEqual(status.status, "RESERVED")
        self.assertIn(status.held_by, ("alice", "bob"))

    async def test_a_different_user_cannot_confirm_a_reservation_they_do_not_hold(
        self,
    ) -> None:
        await self.rbt.up(
            Application(servicers=SERVICERS, initialize=initialize),
        )
        alice = await self.rbt.create_external_context_as(
            name=f"alice-{self.id()}", user_id="alice",
        )
        mallory = await self.rbt.create_external_context_as(
            name=f"mallory-{self.id()}", user_id="mallory",
        )

        await Seat.ref("seat-4").reserve(alice)

        with self.assertRaises(Booking.ConfirmAborted) as caught:
            await Booking.ref(f"booking-{self.id()}").confirm(
                mallory,
                seat_id="seat-4",
                payment_token="tok",
            )
        assert isinstance(caught.exception.error, SeatNotReservedByCallerError)

    async def test_retry_confirm_with_same_idempotency_key_charges_once(
        self,
    ) -> None:
        # REQUIREMENTS.md Test 2: calling `confirm` twice with the
        # same idempotency key (here, the booking's own actor ID)
        # must not charge or email twice.
        #
        # effect_validation is disabled here because it deliberately
        # re-runs writer/workflow bodies (including at_least_once
        # callables) to check they're safe to re-execute — which
        # inflates a raw invocation counter like gateways.charge_count
        # for a reason that has nothing to do with real recovery. See
        # testing-failure-recovery.md, "Assert On State, Not On Call
        # Counts". Real replay safety is what at_least_once's
        # memoization already guarantees; this counter is a convenient
        # test probe, not the invariant under test.
        await self.rbt.up(
            Application(servicers=SERVICERS, initialize=initialize),
            effect_validation=EffectValidation.DISABLED,
        )
        alice = await self.rbt.create_external_context_as(
            name=f"alice-{self.id()}", user_id="alice",
        )
        await Seat.ref("seat-2").reserve(alice)

        booking_id = f"booking-{self.id()}"
        first = await Booking.ref(booking_id).confirm(
            alice, seat_id="seat-2", payment_token="tok",
        )
        second = await Booking.ref(booking_id).confirm(
            alice, seat_id="seat-2", payment_token="tok",
        )

        self.assertEqual(first.booking_id, second.booking_id)
        self.assertEqual(first.seat_id, second.seat_id)

        final = await self._wait_for_terminal_status(alice, booking_id)
        self.assertEqual(final.status, "CONFIRMED")

        seat_status = await Seat.ref("seat-2").get_status(alice)
        self.assertEqual(seat_status.status, "SOLD")

        await self._wait_for_email_sent()
        self.assertEqual(gateways.charge_count, 1)
        self.assertEqual(gateways.email_count, 1)

    async def test_crash_between_charge_and_email_still_completes_exactly_once(
        self,
    ) -> None:
        # REQUIREMENTS.md Test 3: a failure injected between the
        # charge and the email step must not cause a double charge or
        # a double email — the workflow resumes from its last
        # checkpoint (the memoized charge) and completes the
        # remaining steps exactly once. effect_validation disabled —
        # see the comment in the retry test above.
        await self.rbt.up(
            Application(servicers=SERVICERS, initialize=initialize),
            effect_validation=EffectValidation.DISABLED,
        )
        alice = await self.rbt.create_external_context_as(
            name=f"alice-{self.id()}", user_id="alice",
        )
        await Seat.ref("seat-5").reserve(alice)

        gateways.arm_crash_after_charge()

        booking_id = f"booking-{self.id()}"
        await Booking.ref(booking_id).confirm(
            alice, seat_id="seat-5", payment_token="tok",
        )

        final = await self._wait_for_terminal_status(alice, booking_id)
        self.assertEqual(final.status, "CONFIRMED")

        seat_status = await Seat.ref("seat-5").get_status(alice)
        self.assertEqual(seat_status.status, "SOLD")

        await self._wait_for_email_sent()
        self.assertEqual(gateways.charge_count, 1)
        self.assertEqual(gateways.email_count, 1)


if __name__ == "__main__":
    unittest.main()
