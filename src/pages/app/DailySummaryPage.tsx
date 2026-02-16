import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { DailySummaryTab } from "@/components/overview/DailySummaryTab";

export default function DailySummaryPage() {
  return (
    <AppLayout>
      <PageHeader
        title="Resumo Diário"
        description="Termômetro do mês — bata o olho e saiba se está indo bem"
      />
      <DailySummaryTab />
    </AppLayout>
  );
}
