import { HospitalCompareView } from '@/components/HospitalCompareView';

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const { ids } = await searchParams;
  const initialIds = ids
    ? ids
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : undefined;

  return <HospitalCompareView initialIds={initialIds} />;
}

