import { EditableProofPage } from "./EditableProofPage";

export const metadata = { title: "Edit Your Project Page — Buffalo Projects" };

interface Props {
  params: Promise<{ handle: string }>;
}

export default async function EditPage({ params }: Props) {
  const { handle } = await params;
  return <EditableProofPage handle={handle} />;
}
