import React, { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Label,
  LabelList,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

/** 一根K线：x 为横轴分类键（年龄 / 月份键 / 周一日期） */
export interface CandleDatum {
  x: string | number;
  open: number;
  close: number;
  high: number;
  low: number;
  clickable?: boolean;
  [extra: string]: unknown;
}

export interface CandleRefLine {
  x: string | number;
  label?: string;
  /** 手机屏上换用的短标签 */
  mobileLabel?: string;
  color?: string;
  labelColor?: string;
  position?: 'top' | 'insideBottom' | 'insideTop';
  hideLabelOnMobile?: boolean;
}

export interface CandleRefArea {
  x1: string | number;
  x2: string | number;
  label?: string;
}

export interface CandleChartProps {
  data: CandleDatum[];
  xTicks?: Array<string | number>;
  xInterval?: number | 'preserveStartEnd';
  xTickFormatter?: (value: string | number) => string;
  xLabel?: string;
  yDomain?: [number | 'auto', number | 'auto'];
  refLines?: CandleRefLine[];
  refAreas?: CandleRefArea[];
  tooltip?: React.ReactElement;
  markPeak?: boolean;
  onCandleClick?: (datum: CandleDatum) => void;
  /** 指定宽高时不用 ResponsiveContainer（导出静态 SVG 用） */
  width?: number;
  height?: number;
  animate?: boolean;
  animationDuration?: number;
}

// 实体按开收、影线按高低绘制：Bar 的取值是 [low, high]，所以 y / height 就是整根影线
const CandleShape = (props: any) => {
  const { x, y, width, height, payload } = props;
  if (!payload || ![x, y, width, height].every(Number.isFinite)) return null;
  const { open, close, high, low } = payload as CandleDatum;
  const isUp = close >= open;
  const fill = isUp ? '#22c55e' : '#ef4444';
  const stroke = isUp ? '#15803d' : '#b91c1c';
  const range = high - low;
  const pxPerPoint = range > 0 ? height / range : 0;
  const bodyTop = y + (high - Math.max(open, close)) * pxPerPoint;
  const bodyBottom = y + (high - Math.min(open, close)) * pxPerPoint;
  const bodyHeight = Math.max(bodyBottom - bodyTop, 2); // 十字星也要看得见
  const center = x + width / 2;

  return (
    <g style={payload.clickable ? { cursor: 'pointer' } : undefined}>
      <line x1={center} y1={y} x2={center} y2={y + height} stroke={stroke} strokeWidth={width > 6 ? 1.5 : 1} />
      <rect
        x={x}
        y={bodyHeight > bodyBottom - bodyTop ? (bodyTop + bodyBottom) / 2 - 1 : bodyTop}
        width={Math.max(width, 1)}
        height={bodyHeight}
        fill={fill}
        stroke={stroke}
        strokeWidth={width > 4 ? 1 : 0}
        rx={width > 6 ? 1 : 0}
      />
    </g>
  );
};

// 全图最高点打红星
const PeakLabel = (props: any) => {
  const { x, y, width, value, maxHigh } = props;
  if (value !== maxHigh || ![x, y, width].every(Number.isFinite)) return null;
  return (
    <g>
      <path
        d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
        transform={`translate(${x + width / 2 - 6}, ${y - 24}) scale(0.5)`}
        fill="#ef4444"
        stroke="#b91c1c"
        strokeWidth="1"
      />
      <text x={x + width / 2} y={y - 28} fill="#b91c1c" fontSize={10} fontWeight="bold" textAnchor="middle">
        {value}
      </text>
    </g>
  );
};

const CandleChart: React.FC<CandleChartProps> = ({
  data,
  xTicks,
  xInterval = 'preserveStartEnd',
  xTickFormatter,
  xLabel,
  yDomain = [0, 'auto'],
  refLines = [],
  refAreas = [],
  tooltip,
  markPeak = true,
  onCandleClick,
  width,
  height,
  animate = true,
  animationDuration = 1500,
}) => {
  const chartData = useMemo(() => data.map(d => ({ ...d, wick: [d.low, d.high] })), [data]);
  const maxHigh = useMemo(() => (data.length ? Math.max(...data.map(d => d.high)) : 0), [data]);
  const isStatic = width !== undefined && height !== undefined;

  const chart = (
    <ComposedChart
      data={chartData}
      margin={{ top: 30, right: 10, left: 0, bottom: 20 }}
      {...(isStatic ? { width, height } : {})}
    >
      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />

      <XAxis
        dataKey="x"
        ticks={xTicks}
        interval={xTicks ? 'equidistantPreserveStart' : xInterval}
        tickFormatter={xTickFormatter}
        tick={{ fontSize: 10, fill: '#6b7280' }}
        axisLine={{ stroke: '#e5e7eb' }}
        tickLine={false}
        label={xLabel ? { value: xLabel, position: 'insideBottomRight', offset: -5, fontSize: 10, fill: '#9ca3af' } : undefined}
      />

      <YAxis
        domain={yDomain}
        allowDataOverflow={false}
        tick={{ fontSize: 10, fill: '#6b7280' }}
        axisLine={false}
        tickLine={false}
        label={{ value: '运势分', angle: -90, position: 'insideLeft', fontSize: 10, fill: '#9ca3af' }}
      />

      {tooltip && !isStatic && (
        <Tooltip content={tooltip} cursor={{ stroke: '#9ca3af', strokeWidth: 1, strokeDasharray: '4 4' }} />
      )}

      {refAreas.map((area, i) => (
        <ReferenceArea key={`area-${i}`} x1={area.x1} x2={area.x2} fill="#6366f1" fillOpacity={0.06} strokeOpacity={0}>
          {area.label && <Label value={area.label} position="insideBottom" fill="#6366f1" fontSize={10} />}
        </ReferenceArea>
      ))}

      {refLines.map((line, i) => (
        <ReferenceLine
          key={`line-${i}-${line.x}`}
          x={line.x}
          stroke={line.color ?? '#cbd5e1'}
          strokeDasharray="3 3"
          strokeWidth={1}
        >
          {line.label && (
            <Label
              value={line.label}
              position={line.position ?? 'top'}
              fill={line.labelColor ?? '#6366f1'}
              fontSize={10}
              fontWeight="bold"
              className={line.hideLabelOnMobile || (line.mobileLabel && line.mobileLabel !== line.label) ? 'hidden md:block' : undefined}
            />
          )}
          {line.mobileLabel && line.mobileLabel !== line.label && (
            <Label
              value={line.mobileLabel}
              position={line.position ?? 'top'}
              fill={line.labelColor ?? '#6366f1'}
              fontSize={10}
              fontWeight="bold"
              className="md:hidden"
            />
          )}
        </ReferenceLine>
      ))}

      <Bar
        dataKey="wick"
        shape={<CandleShape />}
        isAnimationActive={animate}
        animationDuration={animationDuration}
        onClick={onCandleClick ? (entry: any) => entry?.payload && onCandleClick(entry.payload) : undefined}
      >
        {markPeak && <LabelList dataKey="high" position="top" content={<PeakLabel maxHigh={maxHigh} />} />}
      </Bar>
    </ComposedChart>
  );

  if (isStatic) return chart;
  return (
    <ResponsiveContainer width="100%" height="100%">
      {chart}
    </ResponsiveContainer>
  );
};

export default CandleChart;
