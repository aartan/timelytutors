"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function FavouriteButton({ tutorId }: { tutorId: string }) {
  const { data: session } = useSession();
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!session?.user) return null;

  function toggle() {
    if (pending) return;
    startTransition(async () => {
      const res = await fetch(
        saved ? `/api/favourites?tutorId=${tutorId}` : "/api/favourites",
        {
          method: saved ? "DELETE" : "POST",
          headers: { "Content-Type": "application/json" },
          ...(saved ? {} : { body: JSON.stringify({ tutorId }) }),
        }
      );
      if (res.ok) {
        setSaved(!saved);
        toast.success(saved ? "Removed from saved tutors" : "Saved to your tutors");
        router.refresh();
      } else {
        toast.error("Couldn't update saved tutors");
      }
    });
  }

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={toggle}
      aria-label={saved ? "Remove from saved tutors" : "Save tutor"}
    >
      <Heart className={saved ? "h-4 w-4 fill-current text-destructive" : "h-4 w-4"} />
    </Button>
  );
}
