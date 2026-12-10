import { UserDetailScreen } from "./_components/user-detail-screen";

export default async function UserDetailPage({
  params,
}: PageProps<"/references/users/[id]">) {
  const { id } = await params;
  return <UserDetailScreen rawId={id} />;
}
