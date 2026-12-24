import { DealPage } from "@/dashboard/deal-page";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DealPage dealId={Number(id)} />;
}
