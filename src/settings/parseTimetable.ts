// 엑셀·한글 표에서 복사한 주간 시간표를 알아듣는다. 가로는 월~금, 세로는 교시
import type { Subject } from '../core/types';

export interface PastedTable { rows: (string | null)[][]; fresh: string[] } // rows[교시][요일] = 과목 이름, fresh = 과목 목록에 없는 이름

const squash = (t: string) => t.replace(/\s+/g, '');
const ALIAS: Record<string, string> = { 창의적체험활동: 'activity', 창의체험: 'activity', 창체활동: 'activity', 자율: 'activity', 자율활동: 'activity', 동아리: 'activity', 수익: 'math-work', 수학익힘책: 'math-work' };

export function findSubject(name: string, subjects: Subject[]): Subject | undefined {
  const key = squash(name);
  return subjects.find(s => squash(s.ko) === key) ?? subjects.find(s => s.id === ALIAS[key]);
}

export function parseTimetable(text: string, subjects: Subject[]): PastedTable {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  const tabbed = lines.some(l => l.includes('\t'));
  const cut = (l: string) => (tabbed ? l.split('\t') : l.trim().split(/\s{2,}|\s*[,|]\s*/).length > 1 ? l.trim().split(/\s{2,}|\s*[,|]\s*/) : l.trim().split(/\s+/)).map(c => c.trim());
  let first = -1; // 월요일 칸의 자리
  const rows: (string | null)[][] = [];
  for (const line of lines) {
    const cells = cut(line);
    const mon = cells.findIndex(c => /^월(요일)?$/.test(c));
    if (mon >= 0 && cells.some(c => /^화(요일)?$/.test(c))) { first = tabbed ? mon : -1; continue; }
    if (cells.some(c => /^(점심|급식|중식)/.test(squash(c)))) continue;
    const at = first >= 0 ? first : /^\d{1,2}(교시)?\b|교시/.test(cells[0]) || cells.length === 6 ? 1 : 0;
    const five = Array.from({ length: 5 }, (_, i) => cells[at + i] || null).map(c => (c && /^[-–—.·xX]+$/.test(c) ? null : c));
    rows.push(five);
  }
  while (rows.length && rows[rows.length - 1].every(c => !c)) rows.pop();
  const fresh = [...new Set(rows.flat().filter((c): c is string => !!c && !findSubject(c, subjects)))];
  return { rows, fresh };
}
