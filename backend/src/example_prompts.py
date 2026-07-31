from reboot.application import ExamplePrompt

example_prompts = [
    ExamplePrompt(
        title="Open the interactive seat map",
        prompts=[
            "Show me the seat map for the Northgate vs Ironvale final.",
        ],
    ),
    ExamplePrompt(
        title="Book a seat for the final",
        prompts=[
            "Show me the status of seat-1 for the Northgate vs Ironvale final.",
            "Reserve seat-1 for me.",
            "Confirm my booking for seat-1 using idempotency key "
            "'demo-booking-1' and payment token 'demo-token'.",
        ],
    ),
    ExamplePrompt(
        title="Two buyers race for one seat",
        prompts=[
            "Reserve seat-2 as user demo-user-a.",
            "Now try to reserve seat-2 again as user demo-user-b — it "
            "should fail cleanly since demo-user-a already holds it.",
            "Show me seat-2's real status to confirm only one holder.",
        ],
    ),
    ExamplePrompt(
        title="Retry a confirmation safely",
        prompts=[
            "Reserve seat-3 for me and confirm the booking with "
            "idempotency key 'demo-booking-3'.",
            "Call confirm again with the exact same idempotency key "
            "'demo-booking-3' — this simulates a client retry after a "
            "dropped response.",
            "Get the booking status to show it was only charged once.",
        ],
    ),
]
