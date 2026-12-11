'use client';

import { Icon } from '@/components/Icon';
import {
  getDaysUntilMaintenance,
  type DashboardSummary,
  type DemoEquipmentRecord,
} from '@/lib/demo-data';

export type MaintenanceFilterValue = 'all' | 'overdue' | 'due-soon' | 'scheduled';

function formatShortDate(date: string | null) {
  if (!date) return 'Not scheduled';
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function MaintenanceOverview({
  records,
  summary,
  activeMaintenanceFilter,
  onSelectMaintenanceFilter,
  onInspectRecord,
}: {
  records: DemoEquipmentRecord[];
  summary: DashboardSummary;
  activeMaintenanceFilter: MaintenanceFilterValue;
  onSelectMaintenanceFilter: (value: MaintenanceFilterValue) => void;
  onInspectRecord: (record: DemoEquipmentRecord) => void;
}) {
  const priorityQueue = records
    .filter((item) => {
      if (item.is_overdue) return true;
      const days = getDaysUntilMaintenance(item.maintenance_due);
      return days !== null && days >= 0 && days <= 14;
    })
    .sort((a, b) => {
      if (a.is_overdue && !b.is_overdue) return -1;
      if (!a.is_overdue && b.is_overdue) return 1;
      if (a.is_overdue && b.is_overdue) return b.days_overdue - a.days_overdue;
      return (a.maintenance_due ?? '').localeCompare(b.maintenance_due ?? '');
    });

  return (
    <section className="section-block" id="maintenance" aria-labelledby="maintenance-heading">
      <div className="section-head">
        <div>
          <h2 className="section-title" id="maintenance-heading">
            Maintenance information
          </h2>
          <p className="section-subtitle">
            Last maintenance dates, upcoming service dates, and items needing attention.
          </p>
        </div>
        <div className="maintenance-filter-pills" role="group" aria-label="Filter equipment list by maintenance status">
          <button
            type="button"
            className={`pill-btn ${activeMaintenanceFilter === 'overdue' ? 'is-active-danger' : ''}`}
            onClick={() =>
              onSelectMaintenanceFilter(activeMaintenanceFilter === 'overdue' ? 'all' : 'overdue')
            }
            aria-pressed={activeMaintenanceFilter === 'overdue'}
          >
            <Icon name="alert" size={14} />
            Overdue ({summary.overdueCount})
          </button>
          <button
            type="button"
            className={`pill-btn ${activeMaintenanceFilter === 'due-soon' ? 'is-active-amber' : ''}`}
            onClick={() =>
              onSelectMaintenanceFilter(activeMaintenanceFilter === 'due-soon' ? 'all' : 'due-soon')
            }
            aria-pressed={activeMaintenanceFilter === 'due-soon'}
          >
            <Icon name="clock" size={14} />
            Due soon ({summary.dueSoonCount})
          </button>
          <button
            type="button"
            className={`pill-btn ${activeMaintenanceFilter === 'scheduled' ? 'is-active-teal' : ''}`}
            onClick={() =>
              onSelectMaintenanceFilter(
                activeMaintenanceFilter === 'scheduled' ? 'all' : 'scheduled',
              )
            }
            aria-pressed={activeMaintenanceFilter === 'scheduled'}
          >
            <Icon name="check" size={14} />
            Scheduled ({summary.onTrackCount})
          </button>
        </div>
      </div>

      <div className="panel maintenance-panel">
        <div className="maintenance-grid">
          <div className="maintenance-summary-col">
            <div className="maint-tier maint-tier-overdue">
              <div className="maint-tier-head">
                <span className="maint-tier-title">
                  <Icon name="alert" size={16} /> Overdue for maintenance
                </span>
                <strong>{summary.overdueCount}</strong>
              </div>
              <p>Equipment past its scheduled service date.</p>
            </div>

            <div className="maint-tier maint-tier-due">
              <div className="maint-tier-head">
                <span className="maint-tier-title">
                  <Icon name="clock" size={16} /> Maintenance due soon
                </span>
                <strong>{summary.dueSoonCount}</strong>
              </div>
              <p>Equipment with a next service date within 14 days.</p>
            </div>

            <div className="maint-tier maint-tier-ok">
              <div className="maint-tier-head">
                <span className="maint-tier-title">
                  <Icon name="check" size={16} /> Scheduled later
                </span>
                <strong>{summary.onTrackCount}</strong>
              </div>
              <p>Equipment with a next service date more than 14 days away.</p>
            </div>
          </div>

          <div className="maintenance-queue-col">
            <div className="queue-header">
              <span>Upcoming and overdue service items ({priorityQueue.length})</span>
              <span>Select an item for details</span>
            </div>
            <div className="queue-list" role="list">
              {priorityQueue.slice(0, 6).map((item) => {
                const daysUntil = getDaysUntilMaintenance(item.maintenance_due);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="queue-item queue-item-btn"
                    onClick={() => onInspectRecord(item)}
                  >
                    <div className="queue-item-main">
                      <div className="queue-item-title">{item.name}</div>
                      <div className="queue-item-meta">
                        <span>{item.hospital_name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.department}</span>
                        <span aria-hidden="true">·</span>
                        <span>Last service: {formatShortDate(item.last_serviced)}</span>
                      </div>
                    </div>
                    <div className="queue-item-right">
                      <span className="queue-date">
                        Next: {formatShortDate(item.maintenance_due)}
                      </span>
                      {item.is_overdue ? (
                        <span className="due-badge due-badge-overdue">
                          {item.days_overdue}d overdue
                        </span>
                      ) : (
                        <span className="due-badge due-badge-soon">
                          Due in {daysUntil ?? 0}d
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
