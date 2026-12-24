import { JoinPage } from "@/dashboard/join-page";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <JoinPage dealId={Number(id)} />;
}
