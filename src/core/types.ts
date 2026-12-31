export type LangCode = string;
export interface Translatable { ko: string; tr: Record<LangCode, string> }
export interface Subject extends Translatable { id: string; noBook?: boolean; page?: number } // noBook: 창체처럼 책 꺼낼 게 없는 시간, page: 마지막으로 적은 쪽
export interface Phrase extends Translatable { id: string; icon: string; custom?: boolean }
export interface Period { label: string; start: string; end: string } // "HH:MM"
export type Weekday = 1 | 2 | 3 | 4 | 5;
export type Stage = 0 | 1 | 2 | 3;
export interface School { name: string; office: string; code: string; city: string; lat: number; lon: number }
export interface Student { id: string; no: number; name: string; away: string } // away: 결석한 날(YYYY-MM-DD), 그날 하루만 빠진다
export interface Settings {
  version: 1;
  languages: LangCode[];
  bellSchedule: Period[];
  timetable: Record<Weekday, (string | null)[]>; // 정렬된 교시 순서별 과목 id
  subjects: Subject[];
  phrases: Phrase[];
  lastExtras: string[];
  noise: {
    theme: string; thresholdDb: number; showNumber: boolean; bandFilter: boolean;
    level: number; // 목소리 단계 0 조용히 ~ 3 발표 (thresholdDb는 0단계 기준)
    goalMin: number; // 오늘의 목표: 조용히 이어 간 분, 0이면 끔
    loud: 'full' | 'gentle' | 'still'; // 시끄러울 때 장면: 3단계까지 / 2단계까지 / 그대로
    alertBorder: boolean; // 시끄러울 때 빨간 테두리
    today: { date: string; quietSec: number; bestSec: number; done: boolean }; // 오늘 조용했던 시간 (YYYY-MM-DD 하루만)
  };
  break: { chime: boolean };
  font: string; // src/data/fonts.ts의 id
  look: string; // 화풍: src/data/looks.ts의 id
  classroom: { name: string; grade: number }; // 대시보드 맨 위 (예: 2학년 3반), grade 0 = 안 고름
  events: { name: string; date: string }[]; // 선생님이 넣은 다가오는 날 (date YYYY-MM-DD)
  hiddenEvents: string[]; // 첫 화면에서 숨긴 나이스 행사 이름
  weekly: { day: Weekday; text: string }[]; // 매주 같은 요일 안내 (예: 수 · 체육복)
  notice: { size: number }; // 알림장 글씨 크기 1~5
  school: School; // code가 빈 문자열이면 아직 안 고름
  message: { text: string; date: string; defaults: string[] }; // text는 date(YYYY-MM-DD) 하루만
  mascot: string; // daily, friends 또는 캐릭터 id
  roster: Student[]; // 우리 반 명단 (이 브라우저와 백업 파일에만 있다)
  favorites: string[]; // 첫 화면에 꺼내 둔 도구 id
  sound: boolean; // 새 수업 도구들의 효과음 (쉬는 시간 알림음은 break.chime)
  tools: Record<string, unknown>; // 도구별 저장값: src/core/tools.ts로만 읽고 쓴다
  subjectsRev: number; // 기본 과목 목록을 어느 판까지 받았는지
}
