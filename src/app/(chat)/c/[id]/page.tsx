import { redirect } from 'next/navigation';

type ConversationPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ConversationPage({ params }: ConversationPageProps) {
  const { id } = await params;
  redirect(`/?conversation=${encodeURIComponent(id)}`);
}
