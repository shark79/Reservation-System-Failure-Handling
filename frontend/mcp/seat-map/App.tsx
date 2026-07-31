import { useEffect, useState, type FC } from "react";
import {
  useBooking,
  useSeat,
  useUser,
} from "@api/seat_reservation/v1/booking_rbt_react";
import { BookingDialog, type BookingStage } from "@/components/BookingDialog";
import { Pitch } from "@/components/Pitch";
import { StadiumSeat, type SeatVisualStatus } from "@/components/StadiumSeat";
import { friendlyError } from "@/errors";

const SEAT_IDS = Array.from({ length: 10 }, (_, i) => `seat-${i + 1}`);
const TOP_ROW = SEAT_IDS.slice(0, 5);
const BOTTOM_ROW = SEAT_IDS.slice(5, 10);

// Not security-sensitive (a demo idempotency key), and avoids
// depending on `crypto.randomUUID()` (throws outside a secure
// context, e.g. a non-HTTPS embed).
function randomId(): string {
  return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export const SeatMapApp: FC = () => {
  // No-arg: `User.show_seat_map` is declared on `User`, so the tool
  // call's target auto-resolves the current user — no id plumbing.
  const { user, isLoading } = useUser();

  if (isLoading || user === undefined) {
    return (
      <div className="flex min-h-[200px] items-center justify-center bg-[var(--color-bg)] p-6">
        <p className="text-sm text-[var(--color-neutral-700)]">Loading&hellip;</p>
      </div>
    );
  }

  return <SeatMap userId={user.state_id} />;
};

function SeatMap({ userId }: { userId: string }) {
  const [selectedSeatId, setSelectedSeatId] = useState<string | undefined>();
  const [bookingId, setBookingId] = useState<string | undefined>();
  const [status, setStatus] = useState<string>("Select a seat to get started.");
  const [declinedSeatId, setDeclinedSeatId] = useState<string | undefined>();

  const selectSeat = (seatId: string) => {
    setSelectedSeatId((current) => (current === seatId ? undefined : seatId));
  };

  return (
    <div className="flex flex-col gap-3 bg-[var(--color-bg)] p-4 pb-24">
      <div className="flex flex-col gap-1">
        <span className="font-[var(--font-heading)] text-lg font-extrabold">
          Seat Map
        </span>
        <span className="text-xs text-[var(--color-neutral-700)]">{status}</span>
      </div>

      <div className="flex flex-col gap-1.5 bg-[var(--color-neutral-900)] p-1.5">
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

      {selectedSeatId !== undefined && bookingId === undefined && (
        <BottomBar
          seatId={selectedSeatId}
          userId={userId}
          onDeclined={(seatId, reason) => {
            setDeclinedSeatId(seatId);
            setSelectedSeatId(undefined);
            setStatus(`${seatId.toUpperCase()} declined: ${reason}`);
            setTimeout(() => setDeclinedSeatId(undefined), 600);
          }}
          onConfirmBooking={() => setBookingId(randomId())}
          setStatus={setStatus}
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
          setStatus={setStatus}
        />
      )}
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
    <div className="flex justify-center gap-2 bg-[var(--color-neutral-900)] py-3">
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
  setStatus,
}: {
  seatId: string;
  userId: string;
  onDeclined: (seatId: string, reason: string) => void;
  onConfirmBooking: () => void;
  setStatus: (text: string) => void;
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
    setStatus(`Reserved ${seatId.toUpperCase()}`);
  };

  return (
    <div className="flex items-center justify-between border-2 border-[var(--color-divider)] bg-[var(--color-bg)] px-4 py-3">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-bold">
          {seatId.toUpperCase().replace("-", " ")} selected
        </span>
      </div>
      {alreadyMine ? (
        <button
          onClick={onConfirmBooking}
          className="bg-[var(--color-accent-500)] px-4 py-2 text-sm font-bold uppercase tracking-wide text-[var(--color-neutral-900)] shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-glow)]"
        >
          Confirm Booking
        </button>
      ) : (
        <button
          disabled={busy}
          onClick={reserve}
          className="bg-[var(--color-accent-500)] px-4 py-2 text-sm font-bold uppercase tracking-wide text-[var(--color-neutral-900)] shadow-[var(--shadow-sm)] disabled:opacity-60"
        >
          {busy ? "Reserving..." : "Reserve Seat"}
        </button>
      )}
    </div>
  );
}

function BookingFlow({
  seatId,
  bookingId,
  onDone,
  setStatus,
}: {
  seatId: string;
  bookingId: string;
  onDone: () => void;
  setStatus: (text: string) => void;
}) {
  const booking = useBooking({ id: bookingId });
  const { response } = booking.useGetStatus();
  const [stage, setStage] = useState<BookingStage>("review");
  const [failureReason, setFailureReason] = useState<string | undefined>();

  useEffect(() => {
    if (response?.status === "CONFIRMED" && stage !== "confirmed") {
      setStage("confirmed");
      setStatus(`Booking confirmed for ${seatId.toUpperCase()}`);
    } else if (response?.status === "FAILED" && stage !== "failed") {
      setStage("failed");
      setFailureReason(response.failureReason);
      setStatus(`Booking failed for ${seatId.toUpperCase()}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response?.status]);

  const confirm = async () => {
    setStage("processing");
    setStatus(`Confirming ${seatId.toUpperCase()}...`);
    const { aborted } = await booking.confirm({ seatId, paymentToken: "demo-token" });
    if (aborted !== undefined) {
      setStage("failed");
      setFailureReason(friendlyError(aborted));
    }
    // Success is observed reactively via useGetStatus above (PENDING
    // -> CONFIRMED), not from this response — the workflow keeps
    // running after this call returns.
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
