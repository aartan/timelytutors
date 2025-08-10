"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { sendMessage } from "@/lib/services/messages";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import { messageSchema, zodErrorMessage } from "@/lib/validations";

export async function sendMessageAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const parsed = messageSchema.safeParse({
    conversationId: formData.get("conversationId"),
    body: formData.get("body") || "",
    attachmentUrl: formData.get("attachmentUrl") || undefined,
    attachmentName: formData.get("attachmentName") || undefined,
  });
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };

  if (!rateLimit(rateLimitKey("msg", user.id), 30, 5 * 60_000)) {
    return { ok: false, error: "You're sending messages too quickly — please wait a moment." };
  }

  try {
    await sendMessage({
      senderId: user.id,
      conversationId: parsed.data.conversationId,
      body: parsed.data.body,
      attachmentUrl: parsed.data.attachmentUrl,
      attachmentName: parsed.data.attachmentName,
    });
    revalidatePath("/messages");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Couldn't send the message." };
  }
}
