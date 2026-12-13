import React from 'react';

export function severityLabel(score: number): string {
  if (score >= 8) return 'Critical';
  if (score >= 6) return 'High';
  if (score >= 4) return 'Moderate';
  return 'Low';
}

function segmentColor(index: number): string {
  if (index >= 8) return 'bg-heat-max';
  if (index >= 6) return 'bg-heat-high';
  if (index >= 3) return 'bg-heat-mid';
  return 'bg-heat-low';
}

/** Ten-segment heat bar: the visual signature of a problem's severity. */
export function SeverityMeter({ score, compact = false }: { score: number; compact?: boolean }) {
  const value = Math.max(0, Math.min(10, Math.round(score)));
  return (
    <div
      className="flex items-center gap-2"
      role="img"
      aria-label={`Severity ${value} out of 10, ${severityLabel(value)}`}
    >
      <div className="flex gap-[3px]">
        {Array.from({ length: 10 }).map((_, i) => (
          <span
            key={i}
            className={`${compact ? 'h-3 w-1' : 'h-4 w-1.5'} rounded-[1px] ${
              i < value ? segmentColor(i) : 'bg-line'
            }`}
          />
        ))}
      </div>
      <span className={`tabular-nums text-ink ${compact ? 'text-xs' : 'text-sm font-semibold'}`}>
        {value}
        <span className="text-faint">/10</span>
      </span>
      {!compact && <span className="text-xs text-muted">{severityLabel(value)}</span>}
    </div>
  );
}
