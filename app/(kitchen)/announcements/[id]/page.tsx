import { AnnouncementDetailScreen } from "./_components/announcement-detail-screen";

export default async function AnnouncementDetailPage({
  params,
}: PageProps<"/announcements/[id]">) {
  const { id } = await params;
  return <AnnouncementDetailScreen id={id} />;
}
