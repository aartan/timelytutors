import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { getCommissionRate } from "@/lib/services/settings";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CommissionForm } from "@/components/admin/commission-form";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireRole("ADMIN");
  const rate = await getCommissionRate();

  return (
    <div className="max-w-2xl">
      <PageHeader title="Platform settings" description="Tune how the marketplace operates." />
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Commission</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4 text-sm text-muted-foreground">
              The percentage of each lesson price kept by the platform. Tutor
              payouts are calculated net of this rate automatically.
            </p>
            <CommissionForm rate={rate} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cancellation policy</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>· 100% refund when a student cancels more than 24 hours ahead.</p>
            <p>· 50% refund between 24 and 2 hours ahead.</p>
            <p>· No refund within 2 hours of the lesson.</p>
            <p>· 100% refund whenever a tutor cancels, or when support cancels on the student&apos;s behalf.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
