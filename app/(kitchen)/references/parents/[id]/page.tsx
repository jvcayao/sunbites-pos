import { ParentDetailScreen } from "./_components/parent-detail-screen";

export default async function ParentDetailPage({
  params,
}: PageProps<"/references/parents/[id]">) {
  const { id } = await params;
  return <ParentDetailScreen rawId={id} />;
}
