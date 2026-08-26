import { DepartmentWorkspace } from "@/features/workspace/department-workspace";

export default async function DepartmentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <DepartmentWorkspace slug={slug} />;
}
