// 우리 반 명단: 뽑기·모둠·자리·1인 1역이 함께 쓴다.
import type { Settings, Student } from './types';

export type Rnd = () => number;

// 한 줄에 한 명. "3 김하나", "3. 김하나", "3번 김하나", "김하나" 모두 알아듣는다. 엑셀에서 복사한 탭도 된다.
// 같은 번호+이름이 이미 있으면 id를 지켜 준다 (자리·역할 기록이 안 끊기게)
export function parseRoster(text: string, old: Student[] = []): Student[] {
  const out: Student[] = [];
  const left = [...old];
  let next = 1;
  for (const line of text.split(/\r?\n/)) {
    const m = line.trim().match(/^(?:(\d{1,3})\s*(?:번|[.)\t:]|\s|$)\s*)?(.*)$/);
    if (!m || (!m[1] && !m[2])) continue;
    const no = m[1] ? Number(m[1]) : next;
    const name = m[2].replace(/\s+/g, ' ').trim();
    next = no + 1;
    let i = left.findIndex(s => s.no === no && s.name === name);
    if (i < 0 && name) i = left.findIndex(s => s.name === name);
    const same = i >= 0 ? left.splice(i, 1)[0] : null;
    out.push({ id: same?.id ?? crypto.randomUUID(), no, name, away: same?.away ?? '' });
  }
  return out;
}

export const rosterText = (list: Student[]) => list.map(s => `${s.no} ${s.name}`.trim()).join('\n');
export const numberRoster = (n: number, old: Student[] = []) => parseRoster(Array.from({ length: n }, (_, i) => String(i + 1)).join('\n'), old);

export const labelOf = (s: Student) => s.name || `${s.no}번`;
export const isAway = (s: Student, today: string) => s.away === today;
export const presentStudents = (s: Settings, today: string) => s.roster.filter(x => !isAway(x, today));

export function shuffle<T>(list: readonly T[], rnd: Rnd = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
