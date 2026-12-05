// 干支历法工具：流年 / 流月 / 流日干支与十二"节"的日期（北京时间）。
// 节气用 Meeus 低精度太阳视黄经算法求解，误差约十几分钟，按"日"取用足够。

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;

export type WuXing = '木' | '火' | '土' | '金' | '水';
export const WU_XING: WuXing[] = ['木', '火', '土', '金', '水'];

export const STEM_ELEMENT: Record<string, WuXing> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

// 地支取本气五行
export const BRANCH_ELEMENT: Record<string, WuXing> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};

// 六冲、六合（地支）与五合（天干）
export const BRANCH_CLASH: Record<string, string> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
  卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};
export const BRANCH_HARMONY: Record<string, string> = {
  子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯',
  辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午',
};
export const STEM_COMBINE: Record<string, string> = {
  甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙',
  丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊',
};

// 每个公历月里那个"节"：1月小寒起丑月，2月立春起寅月……12月大雪起子月
export const JIE_NAMES = ['小寒', '立春', '惊蛰', '清明', '立夏', '芒种', '小暑', '立秋', '白露', '寒露', '立冬', '大雪'] as const;

const mod = (n: number, m: number) => ((n % m) + m) % m;

export const ganZhiOf = (index60: number): string => STEMS[mod(index60, 10)] + BRANCHES[mod(index60, 12)];

const MS_PER_DAY = 86400000;
// 1949-10-01 是甲子日
const JIAZI_DAY = Date.UTC(1949, 9, 1) / MS_PER_DAY;

/** 公历日期 → 自 1970-01-01 起的天数（UTC，无时区漂移） */
export const dayNumber = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / MS_PER_DAY;

export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** 流日干支 */
export const dayGanZhi = (y: number, m: number, d: number): string =>
  ganZhiOf(dayNumber(y, m, d) - JIAZI_DAY);

/** 以立春为界的干支年：公历 year 年立春之后的那一年（1984 = 甲子） */
export const yearGanZhi = (year: number): string => ganZhiOf(year - 1984);

/** 干支年 ganZhiYear（以其立春所在公历年表示）的第 k 个节月（k=0 寅月 … k=11 丑月），五虎遁定月干 */
const jieMonthGanZhi = (ganZhiYear: number, k: number): string => {
  const yearStem = mod(ganZhiYear - 1984, 10);
  const yinStem = mod((yearStem % 5) * 2 + 2, 10); // 甲己之年丙作首……
  return STEMS[mod(yinStem + k, 10)] + BRANCHES[mod(2 + k, 12)];
};

/** 在公历 (year, month) 交"节"后起算的那个流月干支，也是该公历月的主导流月 */
export const monthGanZhiOfJie = (year: number, month: number): string => {
  const k = mod(month + 10, 12);
  const ganZhiYear = month === 1 ? year - 1 : year;
  return jieMonthGanZhi(ganZhiYear, k);
};

/** 公历 (year, month) 所属的干支年（1 月尚未立春，仍属上一年） */
export const ganZhiYearOfMonth = (year: number, month: number): string =>
  yearGanZhi(month === 1 ? year - 1 : year);

// ---------- 节气（太阳视黄经） ----------

const RAD = Math.PI / 180;

const sunApparentLongitude = (jde: number): number => {
  const T = (jde - 2451545.0) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * RAD;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
    0.000289 * Math.sin(3 * M);
  const omega = (125.04 - 1934.136 * T) * RAD;
  return mod(L0 + C - 0.00569 - 0.00478 * Math.sin(omega), 360);
};

const jdFromUtcMs = (ms: number) => ms / MS_PER_DAY + 2440587.5;
const utcMsFromJd = (jd: number) => (jd - 2440587.5) * MS_PER_DAY;

const jieCache = new Map<string, { day: number; hour: number; minute: number }>();

/** 公历 (year, month) 中"节"的交节时刻（北京时间） */
export const jieTime = (year: number, month: number): { day: number; hour: number; minute: number } => {
  const key = `${year}-${month}`;
  const cached = jieCache.get(key);
  if (cached) return cached;

  const target = mod(285 + 30 * (month - 1), 360);
  let jde = jdFromUtcMs(Date.UTC(year, month - 1, 6));
  for (let i = 0; i < 50; i++) {
    const diff = mod(target - sunApparentLongitude(jde) + 180, 360) - 180;
    jde += (diff * 365.2422) / 360;
    if (Math.abs(diff) < 1e-7) break;
  }
  const DELTA_T_SECONDS = 69; // TT - UT，量级足够
  const beijing = new Date(utcMsFromJd(jde) - DELTA_T_SECONDS * 1000 + 8 * 3600 * 1000);
  const result = { day: beijing.getUTCDate(), hour: beijing.getUTCHours(), minute: beijing.getUTCMinutes() };
  jieCache.set(key, result);
  return result;
};

export const jieDay = (year: number, month: number) => jieTime(year, month).day;

/** 某一天的流月干支（交节当天即按新月柱算） */
export const dayMonthGanZhi = (y: number, m: number, d: number): string => {
  if (d >= jieDay(y, m)) return monthGanZhiOfJie(y, m);
  return m === 1 ? monthGanZhiOfJie(y - 1, 12) : monthGanZhiOfJie(y, m - 1);
};

/** 某一天所属的干支年（立春当天起换年柱） */
export const dayYearGanZhi = (y: number, m: number, d: number): string => {
  if (m > 2 || (m === 2 && d >= jieDay(y, 2))) return yearGanZhi(y);
  return yearGanZhi(y - 1);
};

/** 把 "木火" / ["木","火"] / "喜木、火" 之类的输入整理成五行数组 */
export const parseElements = (raw: unknown): WuXing[] => {
  const text = Array.isArray(raw) ? raw.join('') : typeof raw === 'string' ? raw : '';
  const found: WuXing[] = [];
  for (const ch of text) {
    if ((WU_XING as string[]).includes(ch) && !found.includes(ch as WuXing)) found.push(ch as WuXing);
  }
  return found;
};

// 五行生克
const GENERATES: Record<WuXing, WuXing> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const generatedBy = (e: WuXing): WuXing => WU_XING.find(x => GENERATES[x] === e)!;

/**
 * 没有 AI 给出的喜用神时的兜底：粗略的扶抑法。
 * 统计四柱天干与地支本气，印比（生我、同我）过半视为身强，喜食伤财官；否则身弱，喜印比。
 */
export const inferXiJi = (bazi: string[]): { xiYong: WuXing[]; ji: WuXing[] } | null => {
  const dayMaster = bazi[2]?.trim().charAt(0);
  const self = dayMaster ? STEM_ELEMENT[dayMaster] : undefined;
  if (!self) return null;
  const support = new Set<WuXing>([self, generatedBy(self)]);
  let score = 0;
  let total = 0;
  bazi.forEach((pillar, idx) => {
    const p = (pillar || '').trim();
    const stem = STEM_ELEMENT[p.charAt(0)];
    const branch = BRANCH_ELEMENT[p.charAt(1)];
    // 日主本身不计；月令（月支）权重加倍
    if (stem && idx !== 2) { total += 1; if (support.has(stem)) score += 1; }
    if (branch) { const w = idx === 1 ? 2 : 1; total += w; if (support.has(branch)) score += w; }
  });
  if (total === 0) return null;
  const strong = score / total >= 0.5;
  const drain = WU_XING.filter(e => !support.has(e));
  return strong ? { xiYong: drain, ji: [...support] } : { xiYong: [...support], ji: drain };
};
