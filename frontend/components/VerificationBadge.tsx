'use client';

import { Icon } from '@/components/Icon';
import { evaluateVerificationFreshness } from '@/lib/hospital-demo-data';
import type { VerificationMetadata } from '@/lib/hospital-types';

export function VerificationBadge({
  metadata,
  compact = false,
}: {
  metadata: VerificationMetadata;
  compact?: boolean;
}) {
  const summary = evaluateVerificationFreshness(metadata);

  const pillClass =
    summary.state === 'Verified'
      ? 'status-available'
      : summary.state === 'Expired'
        ? 'status-overdue-pill'
        : 'status-unknown';

  const iconName =
    summary.state === 'Verified' ? 'shield' : summary.state === 'Expired' ? 'alert' : 'info';

  return (
    <div className={`verification-meta-box ${compact ? 'is-compact' : ''}`}>
      <div className="verification-meta-top">
        <span className={`status-pill ${pillClass}`}>
          <Icon name={iconName} size={12} />
          <span>{summary.label}</span>
        </span>
        {summary.requiresConfirmation && (
          <span className="confirm-required-tag">Hospital confirmation required</span>
        )}
      </div>
      <div className="verification-meta-lines">
        <span>
          <strong>Source:</strong> {summary.sourceText}
        </span>
        <span>
          <strong>Last verified:</strong> {summary.verifiedAtText}
        </span>
        {!compact && (
          <span>
            <strong>Freshness:</strong> {summary.expiryText}
          </span>
        )}
      </div>
    </div>
  );
}

