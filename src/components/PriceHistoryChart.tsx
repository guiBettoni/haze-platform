import { formatBRLValue } from '../lib/catalogAdapter';
import type { PricePoint } from '../types';

interface PriceHistoryChartProps {
  points: PricePoint[];
}

export function PriceHistoryChart({ points }: PriceHistoryChartProps) {
  if (points.length < 2) {
    return null;
  }

  const width = 480;
  const height = 190;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;

  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const prices = points.map((p) => p.price);
  const minVal = Math.min(...prices);
  const maxVal = Math.max(...prices);
  const span = maxVal - minVal || Math.max(10, minVal * 0.1);
  const domainMin = Math.max(0, minVal - span * 0.15);
  const domainMax = maxVal + span * 0.15;

  const getX = (i: number) =>
    padLeft + (points.length === 1 ? chartW / 2 : (i / (points.length - 1)) * chartW);
  const getY = (price: number) =>
    padTop + chartH - ((price - domainMin) / (domainMax - domainMin)) * chartH;

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt.price).toFixed(1)}`)
    .join(' ');

  const minIndex = prices.indexOf(minVal);
  const yTicks = [domainMax, (domainMax + domainMin) / 2, domainMin];

  return (
    <div className="bg-[#FFFFFF] border border-[#181A18] rounded-none p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#181A18]">
        <span className="text-xs text-[#5C5B57]">Variação registrada</span>
        <span className="text-xs font-medium text-[#181A18] tabular-nums">
          Mín: {formatBRLValue(minVal)} · Máx: {formatBRLValue(maxVal)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label={`Histórico de preço entre ${formatBRLValue(minVal)} e ${formatBRLValue(maxVal)}`}
      >
        {yTicks.map((val, idx) => {
          const y = getY(val);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#181A18"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fill="#5C5B57"
                fontSize="10"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {Math.round(val)}
              </text>
            </g>
          );
        })}

        <line
          x1={padLeft}
          x2={width - padRight}
          y1={padTop + chartH}
          y2={padTop + chartH}
          stroke="#181A18"
          strokeWidth="1"
        />

        <path
          d={linePath}
          fill="none"
          stroke="#181A18"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {points.map((pt, i) => {
          const cx = getX(i);
          const cy = getY(pt.price);
          const isMin = i === minIndex;
          return (
            <g key={`${pt.date}-${i}`}>
              <circle
                cx={cx}
                cy={cy}
                r={isMin ? 4.5 : 3}
                fill={isMin ? '#B8E600' : '#181A18'}
                stroke="#181A18"
                strokeWidth="1.5"
              />
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fill="#5C5B57"
                fontSize="10"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {pt.date}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
