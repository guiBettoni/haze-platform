import { ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { CONFIDENCE_LABELS } from '../lib/formatters';
import type { ConfidenceStatus } from '../types/domain';

interface ConfidenceLabelProps {
  status: ConfidenceStatus;
  className?: string;
}

const COLOR_MAP: Record<ConfidenceStatus, string> = {
  confirmed: 'text-[#2C3A2B]',
  partial: 'text-[#C66A3D]',
  unconfirmed: 'text-[#795B43]',
};

export function ConfidenceLabel({ status, className = '' }: ConfidenceLabelProps) {
  const Icon =
    status === 'confirmed'
      ? ShieldCheck
      : status === 'partial'
        ? ShieldAlert
        : ShieldQuestion;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${COLOR_MAP[status]} ${className}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{CONFIDENCE_LABELS[status]}</span>
    </span>
  );
}
