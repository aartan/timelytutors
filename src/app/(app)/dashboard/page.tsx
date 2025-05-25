import { redirect } from "next/navigation";
import { requireUser, portalHome } from "@/lib/session";

export default async function DashboardIndex() {
  const user = await requireUser();
  redirect(portalHome(user.role ?? "STUDENT"));
}
