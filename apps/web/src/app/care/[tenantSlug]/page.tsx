import { PublicCareExperience } from "@/features/care/public-care-experience";

export default async function PublicCarePage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  return <PublicCareExperience tenantSlug={tenantSlug} surface="standalone" />;
}
