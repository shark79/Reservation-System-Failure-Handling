export function friendlyError(aborted: {
  error: { type: string } & Record<string, unknown>;
  message: string;
}): string {
  switch (aborted.error.type) {
    case "SeatAlreadyReservedError":
      return `Too late — this seat is already ${String(
        aborted.error.status,
      ).toLowerCase()}, held by ${String(aborted.error.heldBy)}.`;
    case "SeatNotReservedByCallerError":
      return "You don't hold this seat, so you can't confirm it.";
    case "PermissionDenied":
      return "You don't have access to do that.";
    default:
      return aborted.message || "Something went wrong.";
  }
}
