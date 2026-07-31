"""Deterministic demo/test doubles standing in for a real payment
processor and email provider. Real Reboot apps would call an actual
external service here (see servicer-workflow.md, Bucket 2) — these
stubs exist so the demo and its tests are fast and offline, while
still being called from the workflow the same way a real integration
would be: wrapped in `at_least_once`, one call per successful charge
or send (the workflow's own memoization is what already prevents a
retried `confirm` from invoking these twice — see BookingServicer).
"""

charge_count = 0
email_count = 0

# Test-only hook: when set, raised exactly once, then cleared. Lets a
# test force a crash between the charge and mark-sold/email steps
# without a public request field controlling it (REQUIREMENTS.md
# section 6 and 9, Test 3).
_crash_after_charge: bool = False


async def charge(*, user_id: str, seat_id: str) -> None:
    global charge_count
    charge_count += 1


async def send_confirmation_email(*, user_id: str, seat_id: str) -> None:
    global email_count
    email_count += 1


def reset() -> None:
    """Test-only: reset counters and the crash hook between test cases."""
    global charge_count, email_count, _crash_after_charge
    charge_count = 0
    email_count = 0
    _crash_after_charge = False


def arm_crash_after_charge() -> None:
    """Test-only: the next `maybe_crash_after_charge()` call raises once."""
    global _crash_after_charge
    _crash_after_charge = True


def maybe_crash_after_charge() -> None:
    global _crash_after_charge
    if _crash_after_charge:
        _crash_after_charge = False
        raise RuntimeError(
            "test-injected crash between charge and mark-sold/email"
        )
