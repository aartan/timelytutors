"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { toast } from "sonner";

export function RemoveFavouriteButton({ tutorId }: { tutorId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const res = await fetch(`/api/favourites?tutorId=${tutorId}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Removed from saved tutors");
        router.refresh();
      } else {
        toast.error("Couldn't remove");
      }
    });
  }

  return (
    <button
      onClick={remove}
      disabled={pending}
      aria-label="Remove from saved tutors"
      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-background/90 text-muted-foreground shadow-soft backdrop-blur transition-colors hover:text-destructive"
    >
      <X className="h-4 w-4" />
    </button>
  );
}
