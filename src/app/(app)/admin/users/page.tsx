import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, initials } from "@/lib/format";
import { SuspendButton } from "@/components/admin/suspend-button";
import { ROLE_LABELS } from "@/lib/permissions";
import { Search } from "lucide-react";

export const dynamic = "force-dynamic";

const ROLE_TONE: Record<string, "default" | "secondary" | "soft" | "destructive"> = {
  STUDENT: "secondary",
  PARENT: "secondary",
  TUTOR: "soft",
  ADMIN: "destructive",
};

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole("ADMIN");
  const sp = await searchParams;
  const role = typeof sp.role === "string" && sp.role ? sp.role : undefined;
  const q = typeof sp.q === "string" && sp.q ? sp.q : undefined;

  const users = await db.user.findMany({
    where: {
      ...(role ? { role: role as never } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const counts = await db.user.groupBy({ by: ["role"], _count: { id: true } });
  const countMap = new Map(counts.map((c) => [c.role, c._count.id]));

  return (
    <div>
      <PageHeader
        title="Users"
        description={`${users.length} shown · ${countMap.get("STUDENT") ?? 0} students, ${countMap.get("PARENT") ?? 0} parents, ${countMap.get("TUTOR") ?? 0} tutors`}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <a
          href="/admin/users"
          className={
            "rounded-full border px-3 py-1.5 text-xs font-medium " +
            (!role ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-input")
          }
        >
          All ({users.length > 0 ? countMap.get("STUDENT")! + countMap.get("PARENT")! + countMap.get("TUTOR")! + countMap.get("ADMIN")! : 0})
        </a>
        {(["STUDENT", "PARENT", "TUTOR", "ADMIN"] as const).map((r) => (
          <a
            key={r}
            href={`/admin/users?role=${r}`}
            className={
              "rounded-full border px-3 py-1.5 text-xs font-medium " +
              (role === r ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-input")
            }
          >
            {ROLE_LABELS[r]} ({countMap.get(r) ?? 0})
          </a>
        ))}
      </div>

      <form action="/admin/users" className="mb-4 flex max-w-sm gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search name or email…"
            className="h-9 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm shadow-soft"
          />
        </div>
        <button className="h-9 rounded-lg border border-input bg-card px-4 text-sm font-medium shadow-soft hover:bg-secondary">
          Search
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border bg-card shadow-soft">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={u.image ?? undefined} />
                      <AvatarFallback>{initials(u.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{u.name ?? "—"}</p>
                      <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={ROLE_TONE[u.role] ?? "secondary"}>
                    {ROLE_LABELS[u.role as keyof typeof ROLE_LABELS]}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {formatDate(u.createdAt)}
                </TableCell>
                <TableCell>
                  {u.suspended ? (
                    <Badge variant="destructive">Suspended</Badge>
                  ) : (
                    <Badge variant="success">Active</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <SuspendButton userId={u.id} suspended={u.suspended} name={u.name ?? u.email} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
