'use client';

import type { EquipmentCategory, EquipmentStatus } from '@/lib/api';
import {
  CATEGORY_DESCRIPTIONS,
  STATUS_EXPLANATIONS,
  type DashboardSummary,
} from '@/lib/demo-data';

const STATUS_META: Record<EquipmentStatus, { color: string }> = {
  Available: { color: '#16794f' },
  'In Use': { color: '#265999' },
  'Under Maintenance': { color: '#c27813' },
};

export function StatusDistributionChart({
  summary,
  activeStatus,
  onSelectStatus,
}: {
  summary: DashboardSummary;
  activeStatus: 'All statuses' | EquipmentStatus;
  onSelectStatus: (status: 'All statuses' | EquipmentStatus) => void;
}) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const total = summary.total || 1;

  let cumulativeOffset = 0;
  const segments = summary.statusCounts.map((entry) => {
    const fraction = entry.count / total;
    const dashLength = fraction * circumference;
    const segment = {
      ...entry,
      dashArray: `${dashLength} ${Math.max(0, circumference - dashLength)}`,
      dashOffset: -cumulativeOffset,
      color: STATUS_META[entry.status].color,
      explanation: STATUS_EXPLANATIONS[entry.status],
    };
    cumulativeOffset += dashLength;
    return segment;
  });

  return (
    <article className="panel chart-panel">
      <div className="panel-head">
        <div>
          <h3 className="panel-title">Status breakdown</h3>
          <div className="panel-caption">Select a status to filter the equipment list.</div>
        </div>
      </div>
      <div className="chart-body status-chart-body">
        <div className="donut-wrap">
          <svg
            viewBox="0 0 160 160"
            className="donut-svg"
            role="img"
            aria-label={`Status breakdown: ${summary.available} available, ${summary.inUse} currently in use, ${summary.underMaintenance} under maintenance`}
          >
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="#edf2f0"
              strokeWidth="16"
            />
            {segments.map((seg) => {
              const isSelected = activeStatus === seg.status;
              const isDimmed = activeStatus !== 'All statuses' && !isSelected;
              return (
                <circle
                  key={seg.status}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isSelected ? '19' : '16'}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  strokeLinecap="butt"
                  transform="rotate(-90 80 80)"
                  style={{
                    opacity: isDimmed ? 0.35 : 1,
                    transition: 'opacity 160ms ease, stroke-width 160ms ease',
                    cursor: 'pointer',
                  }}
                  onClick={() =>
                    onSelectStatus(activeStatus === seg.status ? 'All statuses' : seg.status)
                  }
                />
              );
            })}
          </svg>
          <div className="donut-center">
            <span className="donut-total">{summary.total}</span>
            <span className="donut-label">Total items</span>
          </div>
        </div>

        <div className="status-legend" role="list" aria-label="Status counts">
          {segments.map((seg) => {
            const isSelected = activeStatus === seg.status;
            return (
              <button
                key={seg.status}
                type="button"
                className={`legend-row ${isSelected ? 'is-active' : ''}`}
                onClick={() =>
                  onSelectStatus(activeStatus === seg.status ? 'All statuses' : seg.status)
                }
                aria-pressed={isSelected}
              >
                <span className="legend-left">
                  <span
                    className="legend-swatch"
                    style={{ backgroundColor: seg.color }}
                    aria-hidden="true"
                  />
                  <span>
                    <span className="legend-title">{seg.status}</span>
                    <span className="legend-sub">{seg.explanation}</span>
                  </span>
                </span>
                <span className="legend-right">
                  <strong>{seg.count}</strong>
                  <span>{seg.percentage}%</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </article>
  );
}

export function CategoryDistributionChart({
  summary,
  activeCategory,
  onSelectCategory,
}: {
  summary: DashboardSummary;
  activeCategory: 'All categories' | EquipmentCategory;
  onSelectCategory: (category: 'All categories' | EquipmentCategory) => void;
}) {
  const maxCount = Math.max(1, ...summary.categoryCounts.map((item) => item.count));

  return (
    <article className="panel chart-panel">
      <div className="panel-head">
        <div>
          <h3 className="panel-title">Equipment count by category</h3>
          <div className="panel-caption">Select a category to filter the equipment list.</div>
        </div>
        <div className="mini-legend" aria-hidden="true">
          <span>
            <i style={{ background: STATUS_META.Available.color }} /> Available
          </span>
          <span>
            <i style={{ background: STATUS_META['In Use'].color }} /> In Use
          </span>
          <span>
            <i style={{ background: STATUS_META['Under Maintenance'].color }} /> Maintenance
          </span>
        </div>
      </div>
      <div className="chart-body category-chart-body">
        {summary.categoryCounts.map((entry) => {
          const isSelected = activeCategory === entry.category;
          const isDimmed = activeCategory !== 'All categories' && !isSelected;
          const barWidthPct = (entry.count / maxCount) * 100;
          const availPct = entry.count > 0 ? (entry.available / entry.count) * 100 : 0;
          const inUsePct = entry.count > 0 ? (entry.inUse / entry.count) * 100 : 0;
          const maintPct = entry.count > 0 ? (entry.maintenance / entry.count) * 100 : 0;

          return (
            <button
              key={entry.category}
              type="button"
              className={`category-bar-row ${isSelected ? 'is-active' : ''}`}
              style={{ opacity: isDimmed ? 0.45 : 1 }}
              onClick={() =>
                onSelectCategory(activeCategory === entry.category ? 'All categories' : entry.category)
              }
              aria-pressed={isSelected}
            >
              <div className="category-bar-head">
                <span className="category-bar-name">
                  {CATEGORY_DESCRIPTIONS[entry.category].label}
                </span>
                <span className="category-bar-metrics">
                  <strong>{entry.count}</strong> items
                </span>
              </div>
              <div className="category-track" aria-hidden="true">
                <div className="category-fill" style={{ width: `${barWidthPct}%` }}>
                  {availPct > 0 && (
                    <span
                      style={{ width: `${availPct}%`, backgroundColor: STATUS_META.Available.color }}
                    />
                  )}
                  {inUsePct > 0 && (
                    <span
                      style={{ width: `${inUsePct}%`, backgroundColor: STATUS_META['In Use'].color }}
                    />
                  )}
                  {maintPct > 0 && (
                    <span
                      style={{
                        width: `${maintPct}%`,
                        backgroundColor: STATUS_META['Under Maintenance'].color,
                      }}
                    />
                  )}
                </div>
              </div>
              <div className="category-bar-sub">
                {entry.available} available · {entry.inUse} in use · {entry.maintenance} under
                maintenance
              </div>
            </button>
          );
        })}
      </div>
    </article>
  );
}
