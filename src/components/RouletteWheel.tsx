import React, { useMemo } from 'react';
import type { WheelSlice } from '../types/activity';

interface RouletteWheelProps {
  slices: WheelSlice[];
  rotation: number;
  isSpinning: boolean;
  pointerBounce: boolean;
  onSpin: () => void;
  onAddActivity: () => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDegClockwiseFromTop: number) {
  const rad = ((angleDegClockwiseFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function createSlicePath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
): string {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${cx} ${cy}`,
    `L ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function truncateLabel(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(4, maxChars - 1)).trimEnd()}…`;
}

export const RouletteWheel: React.FC<RouletteWheelProps> = ({
  slices,
  rotation,
  isSpinning,
  pointerBounce,
  onSpin,
  onAddActivity,
}) => {
  const cx = 200;
  const cy = 200;
  const outerRadius = 186;
  const wheelRadius = 172;
  const hubRadius = 36;

  // Perimeter bezel degree ticks
  const ticks = useMemo(() => {
    return Array.from({ length: 36 }, (_, i) => {
      const deg = i * 10;
      const p1 = polarToCartesian(cx, cy, outerRadius - 3, deg);
      const p2 = polarToCartesian(cx, cy, outerRadius - (i % 3 === 0 ? 10 : 6), deg);
      return { deg, p1, p2, major: i % 3 === 0 };
    });
  }, []);

  if (slices.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center text-center w-[300px] h-[300px] sm:w-[360px] sm:h-[360px] rounded-full border border-dashed border-[#2A3346] bg-[#121722] p-8">
        <p className="font-display text-lg font-semibold text-[#F3F5F8]">
          No activities in this pool
        </p>
        <p className="mt-2 text-sm text-slate-400 leading-relaxed max-w-[220px]">
          Switch category filter or add a new activity to spin the wheel.
        </p>
        <button
          type="button"
          onClick={onAddActivity}
          className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition"
        >
          Add Activity
        </button>
      </div>
    );
  }

  return (
    <div
      className="relative flex flex-col items-center select-none"
      data-testid="roulette-stage"
      data-spinning={isSpinning ? 'true' : 'false'}
      data-slice-count={slices.length}
    >
      {/* Top 12 o'clock Precision Pointer */}
      <div
        className="relative z-20 -mb-4 transition-transform duration-75"
        style={{
          transform: pointerBounce ? 'rotate(-10deg) translateY(1px)' : 'rotate(0deg)',
          transformOrigin: '50% 6px',
        }}
        aria-hidden="true"
      >
        <svg width="36" height="36" viewBox="0 0 36 36" className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]">
          <path
            d="M18 33 L6 8 C5 5.5 6.8 3 9.5 3 L26.5 3 C29.2 3 31 5.5 30 8 Z"
            fill="#F3F5F8"
            stroke="#0B0E14"
            strokeWidth="2.5"
          />
          <circle cx="18" cy="10" r="3.5" fill="#F59E0B" />
        </svg>
      </div>

      {/* Wheel Dial Container */}
      <div className="relative w-[312px] h-[312px] sm:w-[376px] sm:h-[376px] xl:w-[432px] xl:h-[432px]">
        <svg
          viewBox="0 0 400 400"
          className="w-full h-full drop-shadow-[0_20px_45px_rgba(0,0,0,0.55)]"
          role="img"
          aria-label={`Activity roulette wheel with ${slices.length} weighted activities`}
        >
          {/* Fixed Outer Bezel */}
          <circle
            cx={cx}
            cy={cy}
            r={outerRadius}
            fill="#141923"
            stroke="#263042"
            strokeWidth="3"
          />

          {ticks.map((t) => (
            <line
              key={t.deg}
              x1={t.p1.x}
              y1={t.p1.y}
              x2={t.p2.x}
              y2={t.p2.y}
              stroke={t.major ? '#475569' : '#263042'}
              strokeWidth={t.major ? '2' : '1.25'}
              strokeLinecap="round"
            />
          ))}

          {/* Rotating Wheel Group */}
          <g
            style={{
              transform: `rotate(${rotation}deg)`,
              transformOrigin: `${cx}px ${cy}px`,
              willChange: 'transform',
            }}
          >
            {slices.length === 1 ? (
              <>
                <circle
                  cx={cx}
                  cy={cy}
                  r={wheelRadius}
                  fill={slices[0].color}
                  stroke="#0B0E14"
                  strokeWidth="3"
                />
                <text
                  x={cx}
                  y={cy - 95}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#0B0E14"
                  className="font-display font-bold"
                  fontSize="15"
                >
                  {truncateLabel(slices[0].activity.title, 20)}
                </text>
              </>
            ) : (
              slices.map((slice, index) => {
                const pathData = createSlicePath(
                  cx,
                  cy,
                  wheelRadius,
                  slice.startAngle,
                  slice.endAngle,
                );
                const peg = polarToCartesian(cx, cy, wheelRadius - 5, slice.startAngle);

                // Subtle alternating shade when adjacent slices share a category color
                const prevSame =
                  index > 0 && slices[index - 1].color === slice.color;
                const wrapsSame =
                  slices.length > 2 &&
                  index === slices.length - 1 &&
                  slices[0].color === slice.color;
                let sliceOpacity = 0.96;
                if (prevSame && index % 2 === 1) {
                  sliceOpacity = 0.78;
                } else if (wrapsSame && index % 2 === 0) {
                  sliceOpacity = 0.86;
                }
                const showLabel = slice.sweepAngle >= 15;
                const maxLabelChars = slice.sweepAngle >= 42 ? 18 : slice.sweepAngle >= 26 ? 14 : 10;
                const labelRadius = wheelRadius * 0.61;
                const labelAngle = slice.midAngle;
                // Keep text readable radially along the slice
                const flipText = labelAngle > 180;
                const textRotate = flipText ? labelAngle + 90 : labelAngle - 90;
                const labelPos = polarToCartesian(cx, cy, labelRadius, labelAngle);

                return (
                  <g key={slice.activity.id}>
                    <path
                      d={pathData}
                      fill={slice.color}
                      fillOpacity={sliceOpacity}
                      stroke="#0B0E14"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                    />
                    {showLabel && (
                      <text
                        x={labelPos.x}
                        y={labelPos.y}
                        fill="#0B0E14"
                        fontSize={slice.sweepAngle >= 34 ? '12.5' : '10.5'}
                        fontWeight="700"
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`rotate(${textRotate} ${labelPos.x} ${labelPos.y})`}
                        style={{ fontFamily: 'Outfit, sans-serif' }}
                      >
                        {truncateLabel(slice.activity.title, maxLabelChars)}
                      </text>
                    )}
                    <circle
                      cx={peg.x}
                      cy={peg.y}
                      r="3"
                      fill="#F3F5F8"
                      stroke="#0B0E14"
                      strokeWidth="1.2"
                    />
                  </g>
                );
              })
            )}

            {/* Inner Ring Rim */}
            <circle
              cx={cx}
              cy={cy}
              r={wheelRadius}
              fill="none"
              stroke="#0B0E14"
              strokeWidth="4"
            />
          </g>

          {/* Center Tactile Hub */}
          <circle
            cx={cx}
            cy={cy}
            r={hubRadius + 5}
            fill="#0B0E14"
          />
          <circle
            cx={cx}
            cy={cy}
            r={hubRadius}
            fill="#141923"
            stroke="#2D374B"
            strokeWidth="2.5"
          />
          <circle
            cx={cx}
            cy={cy}
            r={12}
            fill={isSpinning ? '#334155' : '#F59E0B'}
          />
        </svg>

        {/* Accessible Clickable Center Hub Overlay */}
        <button
          type="button"
          onClick={onSpin}
          disabled={isSpinning}
          aria-label="Spin wheel from center hub"
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[72px] h-[72px] rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-not-allowed"
        />
      </div>
    </div>
  );
};
