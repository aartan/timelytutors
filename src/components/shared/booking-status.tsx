import { Badge } from "@/components/ui/badge";
import { BOOKING_STATUS_META } from "@/lib/permissions";

export function BookingStatus({ status }: { status: string }) {
  const meta = BOOKING_STATUS_META[status] ?? BOOKING_STATUS_META.PENDING;
  return <Badge variant={meta.tone}>{meta.label}</Badge>;
}
