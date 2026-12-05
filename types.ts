
export enum Gender {
  MALE = 'Male',
  FEMALE = 'Female',
}

export interface UserInput {
  name?: string;
  gender: Gender;
  birthYear: string;   // 出生年份 (如 1990)
  yearPillar: string;  // 年柱
  monthPillar: string; // 月柱
  dayPillar: string;   // 日柱
  hourPillar: string;  // 时柱
  startAge: string;    // 起运年龄 (虚岁) - Changed to string to handle input field state easily, parse later
  firstDaYun: string;  // 第一步大运干支
  
  // New API Configuration Fields
  modelName: string;   // 使用的模型名称
  apiBaseUrl: string;
  apiKey: string;
}

export interface KLinePoint {
  age: number;
  year: number;
  ganZhi: string; // 当年的流年干支 (如：甲辰)
  daYun?: string; // 当前所在的大运（如：甲子大运），用于图表标记
  open: number;
  close: number;
  high: number;
  low: number;
  score: number;
  reason: string; // 这里现在需要存储详细的流年描述
}

export interface AnalysisData {
  bazi: string[]; // [Year, Month, Day, Hour] pillars
  summary: string;
  summaryScore: number; // 0-10
  
  personality: string;      // 性格分析
  personalityScore: number; // 0-10
  
  industry: string;
  industryScore: number; // 0-10

  fengShui: string;       // 发展风水 (New)
  fengShuiScore: number;  // 0-10 (New)
  
  wealth: string;
  wealthScore: number; // 0-10
  
  marriage: string;
  marriageScore: number; // 0-10
  
  health: string;
  healthScore: number; // 0-10
  
  family: string;
  familyScore: number; // 0-10

  // Crypto / Web3 Specifics
  crypto: string;       // 币圈交易分析
  cryptoScore: number;  // 投机运势评分
  cryptoYear: string;   // 暴富流年 (e.g., 2025 乙巳)
  cryptoStyle: string;  // 适合流派 (现货/合约/链上Alpha)

  // 喜用神 / 忌神（五行），用于推算流日、流周
  xiYongShen?: string[];
  jiShen?: string[];
}

export type KLineTimeframe = 'year' | 'month' | 'week';

/** 流月K线（公历月；ganZhi 为该月交节后的主导流月） */
export interface MonthPoint {
  year: number;
  month: number;      // 1-12
  ganZhi: string;     // 流月干支，如 辛卯
  open: number;
  close: number;
  high: number;
  low: number;
  score: number;
  reason: string;
}

/** 流日（由月线 + 流日干支推算，不直接展示为K线，用于汇总周线） */
export interface DayPoint {
  date: string;        // YYYY-MM-DD
  year: number;
  month: number;
  day: number;
  weekday: number;     // 0=周一 … 6=周日
  ganZhi: string;      // 流日干支
  monthGanZhi: string; // 当日所属流月
  value: number;       // 当日运势值
  mod: number;         // 流日干支对命主的吉凶倾向 -1 ~ 1
  tags: string[];      // 如 "火·喜"、"冲日支"
  jie?: string;        // 当天交节，如 "惊蛰"
}

/** 流周K线（自然周，周一至周日） */
export interface WeekPoint {
  key: string;         // 周一日期 YYYY-MM-DD
  isoYear: number;
  isoWeek: number;
  start: string;       // 本周在数据范围内的第一天
  end: string;
  open: number;
  close: number;
  high: number;
  low: number;
  score: number;
  reason: string;      // 程序根据流日干支生成的要点
  days: DayPoint[];
}

/** 近几年的流月详批（第二轮 AI 结果） */
export interface DetailForecast {
  startYear: number;
  endYear: number;
  xiYongShen: string[];
  jiShen: string[];
  xiJiSource: 'ai' | 'inferred';
  monthPoints: MonthPoint[];
  alignedToYear: boolean; // 月线是否已按年线校准
}

/** 第一步填写的命主信息（导出 JSON 时一并保存，供生成流月提示词使用） */
export interface BirthProfile {
  name?: string;
  gender?: 'Male' | 'Female';
  birthYear?: string;
  startAge?: string;
  firstDaYun?: string;
}

export interface LifeDestinyResult {
  chartData: KLinePoint[];
  analysis: AnalysisData;
  detail?: DetailForecast | null;
  profile?: BirthProfile;
}
