import type React from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  icon?: React.ReactNode;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  icon,
}: EmptyStateProps) {
  return (
    <div className="border border-[#181A18]/25 bg-[#DFD8C5] px-6 py-12 text-center max-w-2xl mx-auto">
      {icon && <div className="flex justify-center mb-4 text-[#626B43]">{icon}</div>}
      <h3 className="font-display text-3xl uppercase tracking-[0.02em] text-[#181A18] mb-2">
        {title}
      </h3>
      <p className="text-sm text-[#574D42] leading-relaxed max-w-md mx-auto mb-6">{description}</p>
      {(actionLabel || secondaryLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="px-5 py-2.5 text-xs font-semibold tracking-wide bg-[#2C3A2B] text-[#EBE6D8] hover:bg-[#181A18] transition-colors cursor-pointer whitespace-nowrap"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondary && (
            <button
              type="button"
              onClick={onSecondary}
              className="px-5 py-2.5 text-xs font-semibold tracking-wide border border-[#181A18] text-[#181A18] hover:bg-[#DFD8C5] transition-colors cursor-pointer whitespace-nowrap"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
