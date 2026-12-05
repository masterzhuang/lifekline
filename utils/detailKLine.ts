// 月线 / 周线推算：
// 1) AI 给出的流月K线先按年线校准（每年 12 根月线拼起来 = 该年年K线）；
// 2) 每个月内按流日干支与喜用神生成逐日走势，且该走势恰好还原月K线的开收高低；
// 3) 逐日走势按自然周（周一至周日）汇总成周K线。
import { AnalysisData, DayPoint, DetailForecast, KLinePoint, MonthPoint, WeekPoint } from '../types';
import {
  BRANCH_CLASH, BRANCH_ELEMENT, BRANCH_HARMONY, JIE_NAMES, STEM_COMBINE, STEM_ELEMENT, WU_XING, WuXing,
  dayGanZhi, dayMonthGanZhi, dayNumber, daysInMonth, inferXiJi, jieDay, monthGanZhiOfJie, parseElements,
} from './ganzhi';

/** 月线/周线覆盖的年数：当前年份 + 之后两年 */
export const DETAIL_YEAR_COUNT = 3;

export const WEEKDAY_CN = ['一', '二', '三', '四', '五', '六', '日'];

const pad2 = (n: number) => String(n).padStart(2, '0');
export const fmtDate = (y: number, m: number, d: number) => `${y}-${pad2(m)}-${pad2(d)}`;
export const shortDate = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
export const monthKey = (year: number, month: number) => `${year}-${pad2(month)}`;

const round1 = (v: number) => Math.round(v * 10) / 10;
const posMod = (n: number, m: number) => ((n % m) + m) % m;

interface Candle { open: number; close: number; high: number; low: number }

const sanitize = <T extends Candle>(c: T): T => ({
  ...c,
  high: Math.max(c.high, c.open, c.close),
  low: Math.min(c.low, c.open, c.close),
});

const toNumber = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** 兼容 {year:2026, month:3} / {month:"2026-03"} / {date:"2026年3月"} 等写法 */
const readYearMonth = (r: Record<string, unknown>): { year: number; month: number } | null => {
  let year = toNumber(r.year);
  let month = typeof r.month === 'number' ? r.month : null;
  const texts = [r.month, r.date, r.ym, r.period].filter((v): v is string => typeof v === 'string');
  for (const text of texts) {
    const full = text.match(/(\d{4})\D{1,3}(\d{1,2})/);
    if (full) { year = year ?? Number(full[1]); month = month ?? Number(full[2]); break; }
    const only = text.match(/^\s*(\d{1,2})\s*月?\s*$/);
    if (only) { month = month ?? Number(only[1]); }
  }
  if (year === null || month === null) return null;
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return null;
  return { year, month };
};

/** 清洗 AI 返回的 monthPoints：补齐字段、修正高低点、流月干支以程序排盘为准、去重排序 */
export const normalizeMonthPoints = (raw: unknown): MonthPoint[] => {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, MonthPoint>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const ym = readYearMonth(r);
    const open = toNumber(r.open);
    const close = toNumber(r.close);
    if (!ym || open === null || close === null) continue;
    const point = sanitize<MonthPoint>({
      year: ym.year,
      month: ym.month,
      ganZhi: monthGanZhiOfJie(ym.year, ym.month),
      open,
      close,
      high: toNumber(r.high) ?? Math.max(open, close),
      low: toNumber(r.low) ?? Math.min(open, close),
      score: toNumber(r.score) ?? close,
      reason: typeof r.reason === 'string' ? r.reason : r.reason == null ? '' : String(r.reason),
    });
    byKey.set(monthKey(ym.year, ym.month), point);
  }
  return [...byKey.values()].sort((a, b) => a.year - b.year || a.month - b.month);
};

/**
 * 把某一年的 12 根月线校准到该年的年K线：
 * 按比例缩放到年线的最高/最低，再令 1 月开盘 = 年开盘、12 月收盘 = 年收盘。
 * 只调整数值，月份之间的相对强弱保持 AI 原样。
 */
export const alignYearMonths = (months: MonthPoint[], yearPoint: KLinePoint): MonthPoint[] => {
  const target = sanitize({ open: yearPoint.open, close: yearPoint.close, high: yearPoint.high, low: yearPoint.low });
  const srcHigh = Math.max(...months.map(m => m.high));
  const srcLow = Math.min(...months.map(m => m.low));
  const span = srcHigh - srcLow;
  const scale = (v: number) =>
    span > 1e-9 ? target.low + ((v - srcLow) * (target.high - target.low)) / span : (target.low + target.high) / 2;

  const out = months.map(m => ({
    ...m,
    open: scale(m.open),
    close: scale(m.close),
    high: scale(m.high),
    low: scale(m.low),
    score: Math.min(100, Math.max(0, scale(m.score))),
  }));
  out[0].open = target.open;
  out[out.length - 1].close = target.close;
  return out.map(m =>
    sanitize({ ...m, open: round1(m.open), close: round1(m.close), high: round1(m.high), low: round1(m.low), score: round1(m.score) }),
  );
};

export interface DetailBuildInput {
  rawMonthPoints: unknown;
  rawXiYong?: unknown;
  rawJi?: unknown;
  chartData: KLinePoint[];
  bazi: string[];
  analysis?: Pick<AnalysisData, 'xiYongShen' | 'jiShen'>;
}

/** 由 AI 的流月结果构建 DetailForecast；没有有效月份时返回 null */
export const buildDetailForecast = (input: DetailBuildInput): DetailForecast | null => {
  const months = normalizeMonthPoints(input.rawMonthPoints);
  if (months.length === 0) return null;

  // 按年分组，12 个月齐全且年线里有该年时做校准
  let alignedToYear = false;
  const years = [...new Set(months.map(m => m.year))];
  const aligned: MonthPoint[] = [];
  for (const year of years) {
    const group = months.filter(m => m.year === year);
    const yearPoint = input.chartData.find(p => Number(p.year) === year);
    if (group.length === 12 && yearPoint) {
      aligned.push(...alignYearMonths(group, yearPoint));
      alignedToYear = true;
    } else {
      aligned.push(...group);
    }
  }

  // 喜用神：本轮 AI > 年线那轮 AI > 程序粗算
  let xiYong = parseElements(input.rawXiYong);
  let ji = parseElements(input.rawJi);
  let xiJiSource: DetailForecast['xiJiSource'] = 'ai';
  if (xiYong.length === 0) {
    xiYong = parseElements(input.analysis?.xiYongShen);
    if (ji.length === 0) ji = parseElements(input.analysis?.jiShen);
  }
  if (xiYong.length === 0) {
    const inferred = inferXiJi(input.bazi);
    xiYong = inferred?.xiYong ?? [];
    ji = inferred?.ji ?? [];
    xiJiSource = 'inferred';
  }
  ji = ji.filter(e => !xiYong.includes(e));
  if (ji.length === 0) ji = WU_XING.filter(e => !xiYong.includes(e));

  return {
    startYear: aligned[0].year,
    endYear: aligned[aligned.length - 1].year,
    xiYongShen: xiYong,
    jiShen: ji,
    xiJiSource,
    monthPoints: aligned,
    alignedToYear,
  };
};

// ---------- 流日 ----------

interface DayInfluence { mod: number; tags: string[] }

/** 流日干支对命主的影响：天干、地支本气各按喜忌计 ±0.5，冲日支 -0.35，合日支 +0.2，合日主 +0.1 */
const dayInfluence = (
  gz: string, dayMaster: string, dayBranch: string, xi: WuXing[], ji: WuXing[],
): DayInfluence => {
  const stem = gz.charAt(0);
  const branch = gz.charAt(1);
  const tags: string[] = [];
  let s = 0;
  for (const el of [STEM_ELEMENT[stem], BRANCH_ELEMENT[branch]]) {
    if (xi.includes(el)) { s += 0.5; tags.push(`喜${el}`); }
    else if (ji.includes(el)) { s -= 0.5; tags.push(`忌${el}`); }
  }
  if (dayBranch && BRANCH_CLASH[branch] === dayBranch) { s -= 0.35; tags.push('冲日支'); }
  if (dayBranch && BRANCH_HARMONY[branch] === dayBranch) { s += 0.2; tags.push('合日支'); }
  if (dayMaster && STEM_COMBINE[stem] === dayMaster) { s += 0.1; tags.push('合日主'); }
  return { mod: Math.max(-1, Math.min(1, s)), tags: [...new Set(tags)] };
};

/**
 * 月内逐日走势：以开盘→收盘的直线为基准，叠加流日吉凶（两端为 0 的正弦桥），
 * 上、下偏离分别缩放到恰好触及月最高、月最低。首日 = 开盘，末日 = 收盘。
 */
const monthPath = (c: Candle, mods: number[]): number[] => {
  const n = mods.length;
  if (n === 1) return [c.close];
  const { open: O, close: C } = c;
  const H = Math.max(c.high, O, C);
  const L = Math.min(c.low, O, C);
  const base = mods.map((_, i) => O + ((C - O) * i) / (n - 1));
  const dev = mods.map((m, i) => m * Math.sin((Math.PI * i) / (n - 1)));
  const values = base.slice();

  const interior = mods.map((_, i) => i).filter(i => i > 0 && i < n - 1);
  const up = interior.filter(i => dev[i] > 1e-9);
  const down = interior.filter(i => dev[i] < -1e-9);

  if (up.length) {
    const k = Math.min(...up.map(i => (H - base[i]) / dev[i]));
    up.forEach(i => { values[i] = base[i] + k * dev[i]; });
  }
  if (down.length) {
    const k = Math.min(...down.map(i => (base[i] - L) / -dev[i]));
    down.forEach(i => { values[i] = base[i] + k * dev[i]; });
  }

  // 兜底：整月没有喜用日（或忌神日）时，指定最吉（最凶）的一天触及最高（最低）
  const eps = 1e-6;
  if (interior.length >= 2) {
    if (Math.max(...values) < H - eps) {
      const j = interior.reduce((a, b) => (mods[b] > mods[a] || (mods[b] === mods[a] && values[b] > values[a]) ? b : a));
      values[j] = H;
    }
    const pool = interior.filter(i => values[i] < H - eps);
    if (Math.min(...values) > L + eps && pool.length) {
      const j = pool.reduce((a, b) => (mods[b] < mods[a] || (mods[b] === mods[a] && values[b] < values[a]) ? b : a));
      values[j] = L;
    }
  }
  return values;
};

/** 由月线 + 流日干支推出逐日走势 */
export const buildDailyPath = (detail: DetailForecast, bazi: string[]): DayPoint[] => {
  const dayPillar = (bazi[2] || '').trim();
  const dayMaster = dayPillar.charAt(0);
  const dayBranch = dayPillar.charAt(1);
  const xi = parseElements(detail.xiYongShen);
  const ji = parseElements(detail.jiShen);

  const days: DayPoint[] = [];
  for (const mp of detail.monthPoints) {
    const n = daysInMonth(mp.year, mp.month);
    const jie = jieDay(mp.year, mp.month);
    const infos = Array.from({ length: n }, (_, i) => {
      const gz = dayGanZhi(mp.year, mp.month, i + 1);
      return { gz, ...dayInfluence(gz, dayMaster, dayBranch, xi, ji) };
    });
    const values = monthPath(mp, infos.map(x => x.mod));
    infos.forEach((info, i) => {
      const d = i + 1;
      days.push({
        date: fmtDate(mp.year, mp.month, d),
        year: mp.year,
        month: mp.month,
        day: d,
        weekday: posMod(dayNumber(mp.year, mp.month, d) + 3, 7),
        ganZhi: info.gz,
        monthGanZhi: dayMonthGanZhi(mp.year, mp.month, d),
        value: values[i],
        mod: info.mod,
        tags: info.tags,
        jie: d === jie ? JIE_NAMES[mp.month - 1] : undefined,
      });
    });
  }
  return days;
};

// ---------- 流周 ----------

const dayLabel = (d: DayPoint) => `周${WEEKDAY_CN[d.weekday]} ${shortDate(d.date)} ${d.ganZhi}`;
const tagText = (d: DayPoint) => (d.tags.length ? `（${d.tags.join('·')}）` : '');

const byGoodness = (a: DayPoint, b: DayPoint) => b.mod - a.mod || b.value - a.value;

const describeWeek = (ds: DayPoint[], open: number, close: number): string => {
  const good = ds.filter(d => d.mod >= 0.25).length;
  const bad = ds.filter(d => d.mod <= -0.25).length;
  const diff = close - open;
  const trend = diff > 0.5 ? '走势上扬' : diff < -0.5 ? '走势回落' : '大致横盘';
  const sorted = ds.slice().sort(byGoodness);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  const parts = [`本周${trend}，喜用日 ${good} 天、忌神日 ${bad} 天。`];
  if (best.mod > 0) parts.push(`最旺：${dayLabel(best)}${tagText(best)}。`);
  if (worst.mod < 0) parts.push(`宜慎：${dayLabel(worst)}${tagText(worst)}。`);
  const jieDayPoint = ds.find(d => d.jie);
  if (jieDayPoint) parts.push(`${shortDate(jieDayPoint.date)} ${jieDayPoint.jie}，交${jieDayPoint.monthGanZhi}月。`);
  return parts.join('');
};

/** 逐日走势按自然周汇总为周K线 */
export const aggregateWeeks = (days: DayPoint[]): WeekPoint[] => {
  const groups = new Map<number, DayPoint[]>();
  for (const day of days) {
    const dn = dayNumber(day.year, day.month, day.day);
    const monday = dn - day.weekday;
    const list = groups.get(monday);
    if (list) list.push(day); else groups.set(monday, [day]);
  }
  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([monday, ds]) => {
      const thursday = new Date((monday + 3) * 86400000);
      const isoYear = thursday.getUTCFullYear();
      const isoWeek = Math.floor((monday + 3 - dayNumber(isoYear, 1, 1)) / 7) + 1;
      const mondayDate = new Date(monday * 86400000);
      const values = ds.map(d => d.value);
      const open = round1(values[0]);
      const close = round1(values[values.length - 1]);
      return {
        key: fmtDate(mondayDate.getUTCFullYear(), mondayDate.getUTCMonth() + 1, mondayDate.getUTCDate()),
        isoYear,
        isoWeek,
        start: ds[0].date,
        end: ds[ds.length - 1].date,
        open,
        close,
        high: round1(Math.max(...values)),
        low: round1(Math.min(...values)),
        score: close,
        reason: describeWeek(ds, open, close),
        days: ds,
      };
    });
};

/** 某月的吉日 / 慎日（各取前两个） */
export const monthHighlights = (days: DayPoint[], year: number, month: number) => {
  const ds = days.filter(d => d.year === year && d.month === month).sort(byGoodness);
  return {
    best: ds.filter(d => d.mod >= 0.5).slice(0, 2),
    worst: ds.filter(d => d.mod <= -0.5).reverse().slice(0, 2),
  };
};

/** 今天所在的月 / 周的键，用于图上标"本月""本周" */
export const currentPeriodKeys = (now = new Date()) => {
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const dn = dayNumber(y, m, d);
  const monday = new Date((dn - posMod(dn + 3, 7)) * 86400000);
  return {
    year: y,
    month: monthKey(y, m),
    week: fmtDate(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate()),
  };
};
