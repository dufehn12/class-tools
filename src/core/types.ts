export type LangCode = string;
export interface Translatable { ko: string; tr: Record<LangCode, string> }
export interface Subject extends Translatable { id: string }
export interface Phrase extends Translatable { id: string; icon: string; custom?: boolean }
export interface Period { label: string; start: string; end: string } // "HH:MM"
export type Weekday = 1 | 2 | 3 | 4 | 5;
export type Stage = 0 | 1 | 2 | 3;
export interface Settings {
  version: 1;
  languages: LangCode[];
  bellSchedule: Period[];
  timetable: Record<Weekday, (string | null)[]>; // 정렬된 교시 순서별 과목 id
  subjects: Subject[];
  phrases: Phrase[];
  lastExtras: string[];
  noise: { theme: string; thresholdDb: number; showNumber: boolean };
  break: { chime: boolean };
}
