import { notFound } from 'next/navigation';
import { HospitalDetailsView } from '@/components/HospitalDetailsView';
import { getHospitalBySlug, ILLUSTRATIVE_HOSPITALS } from '@/lib/hospital-demo-data';

export function generateStaticParams() {
  return ILLUSTRATIVE_HOSPITALS.map((hospital) => ({
    slug: hospital.slug,
  }));
}

export default async function HospitalDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const hospital = getHospitalBySlug(slug);
  if (!hospital) {
    notFound();
  }
  return <HospitalDetailsView hospital={hospital} />;
}

