import React from 'react';
import { RagStatus } from '../../types';

interface ReadinessRingProps {
  percentage: number;
  rag?: RagStatus;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export const ReadinessRing: React.FC<ReadinessRingProps> = ({
  percentage,
  rag,
  size = 96,
  strokeWidth = 8,
  label = 'Readiness',
}) => {
  const safePct = Number.isFinite(percentage) ? percentage : 0;
  const clamped = Math.max(0, Math.min(100, Math.round(safePct)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeClass =
    rag === 'Red'
      ? 'stroke-rose-500 dark:stroke-rose-400'
      : rag === 'Amber'
      ? 'stroke-amber-500 dark:stroke-amber-400'
      : rag === 'Green'
      ? 'stroke-emerald-500 dark:stroke-emerald-400'
      : clamped >= 75
      ? 'stroke-emerald-500 dark:stroke-emerald-400'
      : clamped >= 45
      ? 'stroke-amber-500 dark:stroke-amber-400'
      : 'stroke-rose-500 dark:stroke-rose-400';

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${clamped} percent`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-slate-200 dark:stroke-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          className={`${strokeClass} transition-[stroke-dashoffset] duration-300 ease-out`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
          {clamped}%
        </span>
        {label && (
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
            {label}
          </span>
        )}
      </div>
    </div>
  );
};
