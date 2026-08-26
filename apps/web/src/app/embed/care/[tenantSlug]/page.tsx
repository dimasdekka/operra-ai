import { PublicCareExperience } from "@/features/care/public-care-experience";

export default async function EmbeddedCarePage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  return <PublicCareExperience tenantSlug={tenantSlug} surface="embedded" />;
}
