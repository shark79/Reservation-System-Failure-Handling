import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Confetti } from "@/components/Confetti";
import {
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";

export type BookingStage = "review" | "processing" | "confirmed" | "failed";

export function BookingDialog({
  open,
  seatId,
  stage,
  bookingId,
  failureReason,
  onConfirm,
  onClose,
}: {
  open: boolean;
  seatId: string;
  stage: BookingStage;
  bookingId: string | undefined;
  failureReason: string | undefined;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <>
      <Dialog open={open} onOpenChange={(next) => !next && stage !== "processing" && onClose()}>
        <DialogContent onEscapeKeyDown={(e) => stage === "processing" && e.preventDefault()}>
          {stage === "review" && (
            <>
              <DialogTitle>Confirm Your Seat</DialogTitle>
              <DialogBody>
                <div className="flex justify-between border-2 border-[var(--color-divider)] bg-[var(--color-neutral-100)] px-3 py-2.5">
                  <span className="text-sm font-semibold">
                    {seatId.toUpperCase().replace("-", " ")}
                  </span>
                  <span className="text-sm text-[var(--color-neutral-700)]">
                    Northgate vs Ironvale Final
                  </span>
                </div>
              </DialogBody>
              <DialogActions>
                <Button variant="ghost" onClick={onClose}>
                  Back
                </Button>
                <Button variant="primary" onClick={onConfirm}>
                  Confirm Booking
                </Button>
              </DialogActions>
            </>
          )}

          {stage === "processing" && (
            <DialogBody className="flex flex-col items-center gap-4 px-3 py-8">
              <svg
                viewBox="0 0 24 24"
                width="36"
                height="36"
                className="animate-spin-icon"
                fill="none"
                stroke="var(--color-accent-500)"
                strokeWidth={3}
                strokeLinecap="round"
              >
                <circle cx="12" cy="12" r="9" strokeOpacity={0.25} />
                <path d="M21 12a9 9 0 0 0-9-9" />
              </svg>
              <p className="text-[15px] font-bold">Processing your booking&hellip;</p>
              <p className="text-center text-xs text-[var(--color-neutral-700)]">
                Charging payment, marking the seat sold, sending your confirmation
                email.
              </p>
            </DialogBody>
          )}

          {stage === "confirmed" && (
            <DialogBody className="flex flex-col items-center gap-3.5 px-3 pb-2 pt-3 text-center">
              <div className="animate-pop-in flex h-16 w-16 items-center justify-center bg-[var(--color-accent-500)]">
                <svg
                  viewBox="0 0 24 24"
                  width="32"
                  height="32"
                  fill="none"
                  stroke="#fff"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="4 12 9 17 20 6" />
                </svg>
              </div>
              <p className="font-[var(--font-heading)] text-xl font-extrabold">
                Booking Confirmed!
              </p>
              <p className="text-xs text-[var(--color-neutral-700)]">Booking reference</p>
              <Badge variant="accent">{bookingId?.slice(0, 12) ?? ""}</Badge>
              <p className="text-xs text-[var(--color-neutral-700)]">
                {seatId.toUpperCase().replace("-", " ")} &middot; confirmation email sent
              </p>
              <Separator className="mt-2 w-full" />
              <div className="w-full pt-2">
                <Button variant="primary" size="block" onClick={onClose}>
                  Done
                </Button>
              </div>
            </DialogBody>
          )}

          {stage === "failed" && (
            <>
              <DialogTitle>Booking Failed</DialogTitle>
              <DialogBody>
                <p className="text-sm text-[var(--color-danger-700)]" role="alert">
                  {failureReason || "Something went wrong."}
                </p>
              </DialogBody>
              <DialogActions>
                <Button variant="primary" size="block" onClick={onClose}>
                  Close
                </Button>
              </DialogActions>
            </>
          )}
        </DialogContent>
      </Dialog>
      {stage === "confirmed" && <Confetti />}
    </>
  );
}
