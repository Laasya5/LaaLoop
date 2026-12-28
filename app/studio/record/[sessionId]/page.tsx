import RecordSession from "../record-session";

export const instant = false;

export default async function NewRecordPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <RecordSession key={sessionId} />;
}
