import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { DailySummaryTab } from "@/components/overview/DailySummaryTab";

export default function DailySummaryPage() {
  return (
    <AppLayout>
      <PageHeader
        title="Resumo Diário"
        description="Cockpit executivo — saúde do dia em 30 segundos"
      />
      <DailySummaryTab />
    </AppLayout>
  );
}
