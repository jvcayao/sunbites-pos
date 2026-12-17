import { ReminderParentDetailScreen } from "./_components/reminder-parent-detail-screen";

export default async function ReminderParentDetailPage({
  params,
}: PageProps<"/reminders/[parentId]">) {
  const { parentId } = await params;
  return <ReminderParentDetailScreen parentId={parentId} />;
}
