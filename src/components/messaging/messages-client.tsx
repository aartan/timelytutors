"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { Paperclip, Send, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FieldError } from "@/components/shared/form";
import { cn } from "@/lib/utils";
import { initials, timeAgo } from "@/lib/format";
import { sendMessageAction } from "@/lib/actions/message-actions";
import { toast } from "sonner";

export interface ConversationListItem {
  id: string;
  title: string;
  bookingSubject: string | null;
  otherUser: { id: string; name: string; image: string | null } | null;
  lastMessage: { body: string; createdAt: string; senderId: string } | null;
  updatedAt: string;
  hasUnread: boolean;
}

export interface ThreadMessage {
  id: string;
  body: string;
  attachmentUrl: string | null;
  attachmentName: string | null;
  createdAt: string;
  sender: { id: string; name: string; image: string | null };
}

export function MessagesClient({
  me,
  conversations,
  active,
}: {
  me: { id: string; name: string; image: string | null };
  conversations: ConversationListItem[];
  active: {
    id: string;
    title: string | null;
    otherUser: { id: string; name: string; image: string | null } | null;
    booking: {
      startAt: string;
      subjectName: string;
      childName: string | null;
    } | null;
    messages: ThreadMessage[];
  } | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [body, setBody] = useState("");
  const [file, setFile] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active?.id]);

  function selectConversation(id: string) {
    const next = new URLSearchParams(searchParams.toString());
    next.set("c", id);
    router.replace(`/messages?${next.toString()}`);
  }

  async function uploadFile(f: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("file", f);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setFile({ url: data.url, name: data.name });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function send() {
    if (!active || (!body.trim() && !file)) return;
    setError(null);
    const fd = new FormData();
    fd.set("conversationId", active.id);
    fd.set("body", body.trim());
    if (file) {
      fd.set("attachmentUrl", file.url);
      fd.set("attachmentName", file.name);
    }
    startTransition(async () => {
      const result = await sendMessageAction(fd);
      if (result.ok) {
        setBody("");
        setFile(null);
        router.refresh();
      } else {
        setError(result.error ?? "Couldn't send the message.");
      }
    });
  }

  return (
    <div className="grid h-[calc(100dvh-8.5rem)] min-h-[480px] overflow-hidden rounded-xl border bg-card shadow-soft lg:grid-cols-[320px_1fr]">
      {/* Conversation list */}
      <aside className="flex min-h-0 flex-col border-b lg:border-b-0 lg:border-r">
        <div className="border-b px-4 py-3">
          <h1 className="text-sm font-semibold">Messages</h1>
        </div>
        <ScrollArea className="min-h-0 flex-1">
          {conversations.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              No conversations yet. Book a lesson to start chatting with your tutor.
            </p>
          ) : (
            <ul>
              {conversations.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => selectConversation(c.id)}
                    className={cn(
                      "flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-secondary/60",
                      active?.id === c.id && "bg-secondary/60"
                    )}
                  >
                    <Avatar className="mt-0.5 h-9 w-9">
                      <AvatarImage src={c.otherUser?.image ?? undefined} />
                      <AvatarFallback>{initials(c.otherUser?.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-medium">
                          {c.otherUser?.name ?? c.title}
                        </p>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {timeAgo(c.updatedAt)}
                        </span>
                      </div>
                      <p
                        className={cn(
                          "mt-0.5 truncate text-xs",
                          c.hasUnread ? "font-semibold text-foreground" : "text-muted-foreground"
                        )}
                      >
                        {c.lastMessage
                          ? (c.lastMessage.senderId === me.id ? "You: " : "") + c.lastMessage.body
                          : c.bookingSubject ?? "New conversation"}
                      </p>
                    </div>
                    {c.hasUnread && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </aside>

      {/* Thread */}
      {active ? (
        <section className="flex min-h-0 flex-col">
          <div className="border-b px-5 py-3">
            <div className="flex items-center gap-3">
              <Avatar className="h-8 w-8">
                <AvatarImage src={active.otherUser?.image ?? undefined} />
                <AvatarFallback>{initials(active.otherUser?.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {active.otherUser?.name ?? "Conversation"}
                </p>
                {active.booking && (
                  <p className="truncate text-xs text-muted-foreground">
                    {active.booking.subjectName}
                    {active.booking.childName ? ` · for ${active.booking.childName}` : ""} ·{" "}
                    {format(new Date(active.booking.startAt), "d MMM, HH:mm")}
                  </p>
                )}
              </div>
            </div>
          </div>

          <ScrollArea className="min-h-0 flex-1 bg-background/40">
            <div className="space-y-3 p-5">
              {active.messages.map((m) => {
                const mine = m.sender.id === me.id;
                return (
                  <div key={m.id} className={cn("flex items-end gap-2.5", mine && "flex-row-reverse")}>
                    <Avatar className="h-7 w-7">
                      <AvatarImage src={m.sender.image ?? undefined} />
                      <AvatarFallback>{initials(m.sender.name)}</AvatarFallback>
                    </Avatar>
                    <div className={cn("max-w-[75%] space-y-1", mine && "text-right")}>
                      <div
                        className={cn(
                          "inline-block rounded-2xl px-3.5 py-2 text-left text-sm shadow-soft",
                          mine
                            ? "rounded-br-md bg-primary text-primary-foreground"
                            : "rounded-bl-md border bg-card"
                        )}
                      >
                        {m.attachmentUrl && (
                          <a
                            href={m.attachmentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mb-1.5 flex items-center gap-2 rounded-lg bg-black/10 px-2.5 py-1.5 text-xs font-medium underline-offset-2 hover:underline"
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            {m.attachmentName ?? "Attachment"}
                          </a>
                        )}
                        <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      </div>
                      <p className="px-1 text-[10px] text-muted-foreground">
                        {format(new Date(m.createdAt), "d MMM, HH:mm")}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
          </ScrollArea>

          <div className="border-t p-3">
            {file && (
              <div className="mb-2 flex items-center gap-2 rounded-lg bg-secondary px-3 py-1.5 text-xs">
                <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="truncate font-medium">{file.name}</span>
                <button
                  onClick={() => setFile(null)}
                  className="ml-auto cursor-pointer text-muted-foreground hover:text-foreground"
                  aria-label="Remove attachment"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {error && <FieldError message={error} />}
            <div className="flex items-end gap-2">
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadFile(f);
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => fileRef.current?.click()}
                loading={uploading}
                aria-label="Attach a file"
              >
                <Paperclip className="h-4 w-4" />
              </Button>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Write a message… (Enter to send)"
                rows={1}
                className="max-h-32 min-h-[42px] flex-1 resize-none"
              />
              <Button type="button" size="icon" onClick={send} loading={pending} aria-label="Send">
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
              For safeguarding, all messages stay on-platform. Children never have
              direct accounts — tutors talk to parents.
            </p>
          </div>
        </section>
      ) : (
        <div className="hidden items-center justify-center lg:flex">
          <div className="text-center">
            <p className="font-medium">Select a conversation</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose a thread from the list to start chatting.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
