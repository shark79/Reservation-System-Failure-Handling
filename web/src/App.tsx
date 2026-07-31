import { useSignIn, useSignOut } from "@reboot-dev/reboot-react";
import { useEffect, useState } from "react";
import { ActivitySidebar, type ActivityEntry } from "@/components/ActivitySidebar";
import { BookingDialog, type BookingStage } from "@/components/BookingDialog";
import { Pitch } from "@/components/Pitch";
import { StadiumSeat, type SeatVisualStatus } from "@/components/StadiumSeat";
import { Button } from "@/components/ui/button";
import {
  useBooking,
  useSeat,
  useUser,
} from "./api/seat_reservation/v1/booking_rbt_react";
import { friendlyError } from "./errors";

const SEAT_IDS = Array.from({ length: 10 }, (_, i) => `seat-${i + 1}`);
const TOP_ROW = SEAT_IDS.slice(0, 5);
const BOTTOM_ROW = SEAT_IDS.slice(5, 10);

// Not security-sensitive (a demo idempotency key), and avoids depending
// on `crypto.randomUUID()` — which throws outside a secure context
// (plain http:// on a non-localhost host, e.g. Vite's printed Network
// URL) and would otherwise crash this component's first render.
function randomId(): string {
  return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export default function App() {
  const { user, isLoading } = useUser();
  const signIn = useSignIn();
  const signOut = useSignOut();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-[var(--color-neutral-700)]">Loading&hellip;</p>
      </div>
    );
  }

  if (user === undefined) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="font-[var(--font-heading)] text-xs font-extrabold uppercase tracking-[0.15em] text-[var(--color-accent-700)]">
          Championship Final
        </span>
        <h1 className="font-[var(--font-heading)] text-4xl font-extrabold">
          Northgate vs Ironvale
        </h1>
        <p className="text-sm text-[var(--color-neutral-700)]">
          Iron Stadium, Meridian City &middot; Kickoff 20:00
        </p>
        <Button variant="primary" onClick={() => signIn()} className="mt-4">
          Sign In To Book A Seat
        </Button>
      </div>
    );
  }

  return <SignedInApp userId={user.state_id} onSignOut={() => signOut()} />;
}

function SignedInApp({ userId, onSignOut }: { userId: string; onSignOut: () => void }) {
  const [selectedSeatId, setSelectedSeatId] = useState<string | undefined>();
  // Defined the instant the booking dialog should be open — reserving a
  // seat alone doesn't set this; only clicking "Confirm Booking" does.
  const [bookingId, setBookingId] = useState<string | undefined>();
  const [log, setLog] = useState<ActivityEntry[]>([]);
  const [declinedSeatId, setDeclinedSeatId] = useState<string | undefined>();

  const logEvent = (text: string, accent: ActivityEntry["accent"] = "accent") => {
    const id = Date.now() + Math.random();
    setLog((prev) => [{ id, text, accent }, ...prev].slice(0, 20));
  };

  const selectSeat = (seatId: string) => {
    setSelectedSeatId((current) => (current === seatId ? undefined : seatId));
  };

  return (
    <div className="flex min-h-screen flex-col">
      <TopNav onSignOut={onSignOut} />
      <div className="flex flex-1">
        <main className="flex min-w-0 flex-1 flex-col items-center gap-5 px-6 pb-40 pt-8">
          <div className="flex w-full flex-col gap-1">
            <h1 className="font-[var(--font-heading)] text-3xl font-extrabold">
              Select Your Seat
            </h1>
            <p className="text-sm text-[var(--color-neutral-700)]">
              Iron Stadium, Meridian City &middot; Kickoff 20:00
            </p>
          </div>

          <Legend />

          <div className="flex w-full flex-col gap-1.5 bg-[var(--color-neutral-900)] p-1.5">
            <SeatBand
              seatIds={TOP_ROW}
              userId={userId}
              selectedSeatId={selectedSeatId}
              declinedSeatId={declinedSeatId}
              onSelect={selectSeat}
            />
            <Pitch />
            <SeatBand
              seatIds={BOTTOM_ROW}
              userId={userId}
              selectedSeatId={selectedSeatId}
              declinedSeatId={declinedSeatId}
              onSelect={selectSeat}
            />
          </div>
        </main>

        <ActivitySidebar entries={log} />
      </div>

      {selectedSeatId !== undefined && bookingId === undefined && (
        <BottomBar
          seatId={selectedSeatId}
          userId={userId}
          onDeclined={(seatId, reason) => {
            setDeclinedSeatId(seatId);
            setSelectedSeatId(undefined);
            logEvent(`${seatId.toUpperCase()} declined: ${reason}`, "danger");
            setTimeout(() => setDeclinedSeatId(undefined), 600);
          }}
          onConfirmBooking={() => setBookingId(randomId())}
          logEvent={logEvent}
        />
      )}

      {bookingId !== undefined && selectedSeatId !== undefined && (
        <BookingFlow
          seatId={selectedSeatId}
          bookingId={bookingId}
          onDone={() => {
            setBookingId(undefined);
            setSelectedSeatId(undefined);
          }}
          logEvent={logEvent}
        />
      )}
    </div>
  );
}

function TopNav({ onSignOut }: { onSignOut: () => void }) {
  return (
    <header className="flex items-center justify-between border-b-2 border-[var(--color-divider)] px-8 py-4">
      <span className="font-[var(--font-heading)] text-lg font-extrabold tracking-tight">
        SEAT RESERVATION SYSTEM
      </span>
      <div className="flex items-center gap-4">
        <span className="hidden text-sm text-[var(--color-neutral-700)] sm:inline">
          Championship Final &middot; Northgate vs Ironvale
        </span>
        <Button variant="ghost" onClick={onSignOut}>
          Sign Out
        </Button>
      </div>
    </header>
  );
}

function Legend() {
  const items: { color: string; label: string; glow?: boolean }[] = [
    { color: "var(--color-accent-500)", label: "Available", glow: true },
    { color: "var(--color-accent-700)", label: "Selected / Reserved" },
    { color: "var(--color-neutral-300)", label: "Sold" },
  ];
  return (
    <div className="flex w-full flex-wrap items-center gap-7">
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-2">
          <span
            className="block h-3.5 w-3.5"
            style={{
              background: it.color,
              boxShadow: it.glow ? "0 0 8px 1px var(--color-accent-400)" : undefined,
            }}
          />
          <span className="text-[13px] text-[var(--color-neutral-700)]">{it.label}</span>
        </div>
      ))}
    </div>
  );
}

function SeatBand({
  seatIds,
  userId,
  selectedSeatId,
  declinedSeatId,
  onSelect,
}: {
  seatIds: string[];
  userId: string;
  selectedSeatId: string | undefined;
  declinedSeatId: string | undefined;
  onSelect: (seatId: string) => void;
}) {
  return (
    <div className="flex justify-center gap-3 bg-[var(--color-neutral-900)] py-4">
      {seatIds.map((seatId) => (
        <SeatCell
          key={seatId}
          seatId={seatId}
          userId={userId}
          selected={selectedSeatId === seatId}
          declined={declinedSeatId === seatId}
          onSelect={() => onSelect(seatId)}
        />
      ))}
    </div>
  );
}

function SeatCell({
  seatId,
  userId,
  selected,
  declined,
  onSelect,
}: {
  seatId: string;
  userId: string;
  selected: boolean;
  declined: boolean;
  onSelect: () => void;
}) {
  const seat = useSeat({ id: seatId });
  const { response } = seat.useGetStatus();

  const status: SeatVisualStatus =
    response === undefined
      ? "AVAILABLE"
      : response.status === "SOLD"
        ? "SOLD"
        : response.status === "RESERVED"
          ? response.heldBy === userId
            ? "RESERVED_BY_ME"
            : "RESERVED_BY_OTHER"
          : "AVAILABLE";

  return (
    <StadiumSeat
      seatId={seatId}
      status={status}
      selected={selected}
      declined={declined}
      onSelect={onSelect}
    />
  );
}

function BottomBar({
  seatId,
  userId,
  onDeclined,
  onConfirmBooking,
  logEvent,
}: {
  seatId: string;
  userId: string;
  onDeclined: (seatId: string, reason: string) => void;
  onConfirmBooking: () => void;
  logEvent: (text: string, accent?: ActivityEntry["accent"]) => void;
}) {
  const seat = useSeat({ id: seatId });
  const { response } = seat.useGetStatus();
  const [busy, setBusy] = useState(false);

  const alreadyMine = response?.status === "RESERVED" && response.heldBy === userId;

  const reserve = async () => {
    setBusy(true);
    const { aborted } = await seat.reserve();
    setBusy(false);
    if (aborted !== undefined) {
      onDeclined(seatId, friendlyError(aborted));
      return;
    }
    logEvent(`Reserved ${seatId.toUpperCase()}`);
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 flex items-center justify-between border-t-2 border-[var(--color-divider)] bg-[var(--color-bg)] px-8 py-4 shadow-[var(--shadow-lg)]">
      <div className="flex flex-col gap-0.5">
        <span className="text-[15px] font-bold">
          {seatId.toUpperCase().replace("-", " ")} selected
        </span>
        <span className="text-[13px] text-[var(--color-neutral-700)]">
          Northgate vs Ironvale Final
        </span>
      </div>
      {alreadyMine ? (
        <Button variant="primary" onClick={onConfirmBooking}>
          Confirm Booking
        </Button>
      ) : (
        <Button variant="primary" disabled={busy} onClick={reserve}>
          {busy ? "Reserving..." : "Reserve Seat"}
        </Button>
      )}
    </div>
  );
}

function BookingFlow({
  seatId,
  bookingId,
  onDone,
  logEvent,
}: {
  seatId: string;
  bookingId: string;
  onDone: () => void;
  logEvent: (text: string, accent?: ActivityEntry["accent"]) => void;
}) {
  const booking = useBooking({ id: bookingId });
  const { response } = booking.useGetStatus();
  const [stage, setStage] = useState<BookingStage>("review");
  const [failureReason, setFailureReason] = useState<string | undefined>();

  useEffect(() => {
    if (response?.status === "CONFIRMED" && stage !== "confirmed") {
      setStage("confirmed");
      logEvent(`Booking confirmed for ${seatId.toUpperCase()}`);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    } else if (response?.status === "FAILED" && stage !== "failed") {
      setStage("failed");
      setFailureReason(response.failureReason);
      logEvent(`Booking failed for ${seatId.toUpperCase()}`, "danger");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response?.status]);

  const confirm = async () => {
    setStage("processing");
    logEvent(`Confirming ${seatId.toUpperCase()}...`);
    const { aborted } = await booking.confirm({ seatId, paymentToken: "demo-token" });
    if (aborted !== undefined) {
      setStage("failed");
      setFailureReason(friendlyError(aborted));
    }
    // Success is observed reactively via useGetStatus above (PENDING ->
    // CONFIRMED), not from this response — the workflow keeps running
    // after this call returns.
  };

  return (
    <BookingDialog
      open
      seatId={seatId}
      stage={stage}
      bookingId={bookingId}
      failureReason={failureReason}
      onConfirm={confirm}
      onClose={onDone}
    />
  );
}
