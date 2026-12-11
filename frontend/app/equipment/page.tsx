import { HospitalEquipmentFinder } from '@/components/HospitalEquipmentFinder';
import { PublicDashboard } from '@/components/PublicDashboard';

export default function EquipmentMonitorPage() {
  return (
    <div className="public-shell">
      <HospitalEquipmentFinder />
      <PublicDashboard embedded />
    </div>
  );
}
