// 年线 / 月线 / 周线三种图的配置。页面上的交互图和"保存网页"导出的静态图共用这里。
import { CandleChartProps, CandleDatum, CandleRefLine } from './CandleChart';
import { MonthTooltip, WeekTooltip, YearTooltip } from './KLineTooltips';
import { DayPoint, KLinePoint, MonthPoint, WeekPoint } from '../types';
import { monthKey } from '../utils/detailKLine';
import { yearGanZhi } from '../utils/ganzhi';

export type YearFilter = 'all' | number;

const NOW_LINE = { color: '#f59e0b', labelColor: '#d97706', position: 'insideBottom' as const };

/** 月线、周线按可见数据自适应纵轴，留出上方画红星、下方写"本月"的空间 */
const fitDomain = (points: Array<{ high: number; low: number }>): [number, number] => {
  if (!points.length) return [0, 100];
  const hi = Math.max(...points.map(p => p.high));
  const lo = Math.min(...points.map(p => p.low));
  const pad = Math.max(2, (hi - lo) * 0.15);
  return [Math.max(0, Math.floor(lo - pad)), Math.ceil(hi + pad)];
};

const daYunLookup = (chartData: KLinePoint[]) => (year: number) =>
  chartData.find(p => Number(p.year) === year)?.daYun;

/** 年份分界线：桌面端写"2028 戊申 · 交己未运"，手机端只写"2028 戊申" */
const yearLine = (x: string, year: number, chartData: KLinePoint[]): CandleRefLine => {
  const daYunOf = daYunLookup(chartData);
  const dy = daYunOf(year);
  const prev = daYunOf(year - 1);
  const short = `${year} ${yearGanZhi(year)}`;
  return { x, label: dy && prev && dy !== prev ? `${short} · 交${dy}运` : short, mobileLabel: short };
};

export interface YearChartOptions {
  detailRange: [number, number];
  hasDetail: boolean;
  onDrill?: (year: number) => void;
}

export const yearChartProps = (data: KLinePoint[], opts: YearChartOptions): CandleChartProps => {
  const [start, end] = opts.detailRange;
  const inRange = (year: number) => year >= start && year <= end;
  const points: CandleDatum[] = data.map(d => ({
    ...d,
    x: d.age,
    clickable: Boolean(opts.onDrill) && inRange(Number(d.year)),
  }));
  const daYunChanges = data.filter((d, i) => i === 0 || d.daYun !== data[i - 1].daYun);
  const band = data.filter(d => inRange(Number(d.year)));

  return {
    data: points,
    xInterval: 9,
    xLabel: '年龄',
    yDomain: [0, 'auto'],
    refLines: daYunChanges.map(p => ({ x: p.age, label: p.daYun, hideLabelOnMobile: true })),
    refAreas: band.length ? [{ x1: band[0].age, x2: band[band.length - 1].age, label: '月/周线' }] : [],
    tooltip: <YearTooltip drillYears={opts.hasDetail} />,
    onCandleClick: opts.onDrill
      ? d => {
          const year = Number(d.year);
          if (inRange(year)) opts.onDrill!(year);
        }
      : undefined,
  };
};

export interface MonthChartOptions {
  filter: YearFilter;
  days: DayPoint[];
  chartData: KLinePoint[];
  nowKey?: string;
}

export const monthChartProps = (months: MonthPoint[], opts: MonthChartOptions): CandleChartProps => {
  const visible = opts.filter === 'all' ? months : months.filter(m => m.year === opts.filter);
  const points: CandleDatum[] = visible.map(m => ({ ...m, x: monthKey(m.year, m.month) }));

  const refLines: CandleRefLine[] = visible
    .filter((m, i) => i === 0 || m.year !== visible[i - 1].year)
    .map(m => yearLine(monthKey(m.year, m.month), m.year, opts.chartData));
  if (opts.nowKey && points.some(p => p.x === opts.nowKey)) {
    refLines.push({ x: opts.nowKey, label: '本月', ...NOW_LINE });
  }

  // 一年以内每月一个刻度，多年时每季度一个
  const ticks = points.filter((_, i) => visible.length <= 12 || visible[i].month % 3 === 1).map(p => p.x);

  return {
    data: points,
    xTicks: ticks,
    xTickFormatter: v => `${Number(String(v).slice(5, 7))}月`,
    yDomain: fitDomain(visible),
    refLines,
    tooltip: <MonthTooltip days={opts.days} daYunOf={daYunLookup(opts.chartData)} />,
    animationDuration: 800,
  };
};

export interface WeekChartOptions {
  filter: YearFilter;
  chartData: KLinePoint[];
  nowKey?: string;
}

export const weekChartProps = (weeks: WeekPoint[], opts: WeekChartOptions): CandleChartProps => {
  // 单看某一年时按 ISO 周年归属（与"××年第N周"一致）
  const visible = opts.filter === 'all' ? weeks : weeks.filter(w => w.isoYear === opts.filter);
  const points: CandleDatum[] = visible.map(w => ({ ...w, x: w.key }));
  const inScope = (year: number) => opts.filter === 'all' || year === opts.filter;

  // 刻度落在包含每月 1 日的那一周；多年时只标季度
  const tickLabels = new Map<string, string>();
  visible.forEach((w, i) => {
    const first = w.days.find(d => d.day === 1 && inScope(d.year));
    if (first && (visible.length <= 60 || first.month % 3 === 1)) tickLabels.set(w.key, `${first.month}月`);
    else if (i === 0 && w.days[0].day <= 7) tickLabels.set(w.key, `${w.days[0].month}月`);
  });

  const refLines: CandleRefLine[] = [];
  visible.forEach((w, i) => {
    const newYear = w.days.find(d => d.month === 1 && d.day === 1 && inScope(d.year));
    if (newYear) refLines.push(yearLine(w.key, newYear.year, opts.chartData));
    else if (i === 0) refLines.push(yearLine(w.key, opts.filter === 'all' ? w.days[0].year : opts.filter, opts.chartData));
  });
  if (opts.nowKey && points.some(p => p.x === opts.nowKey)) {
    refLines.push({ x: opts.nowKey, label: '本周', ...NOW_LINE });
  }

  return {
    data: points,
    xTicks: [...tickLabels.keys()],
    xTickFormatter: v => tickLabels.get(String(v)) ?? '',
    yDomain: fitDomain(visible),
    refLines,
    tooltip: <WeekTooltip />,
    animationDuration: 800,
  };
};
