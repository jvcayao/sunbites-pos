import { PreRegistrationDetailScreen } from "./_components/pre-registration-detail-screen";

export default async function PreRegistrationDetailPage({
  params,
}: PageProps<"/pre-registrations/[id]">) {
  const { id } = await params;
  return <PreRegistrationDetailScreen rawId={id} />;
}
