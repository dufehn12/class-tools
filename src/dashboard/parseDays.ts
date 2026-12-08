// 한 줄 입력·학교 월중계획 붙여넣기 → 날짜와 행사 이름.
// 학교마다 표 모양이 달라서, 줄마다 아는 날짜 모양을 차례로 찾고 남은 글을 이름으로 본다.
export interface ParsedDay { line: string; name: string; date: string | null }

const WD = '[월화수목금토일]';
const PATTERNS: { re: RegExp; md: (m: RegExpMatchArray, month: number) => [number, number] }[] = [
  { re: /(\d{1,2})\s*월\s*(\d{1,2})\s*일/, md: m => [+m[1], +m[2]] },                                   // 12월 13일
  { re: /(?<![\d.])(\d{1,2})\s*[./]\s*(\d{1,2})(?![\d.])/, md: m => [+m[1], +m[2]] },                     // 12.13, 12/13
  // 표 줄 머리: 13 금, 14(월). 띄어쓰기나 괄호가 있어야 함 ("12월 행사" 제목 줄과 구분)
  { re: new RegExp(`^(\\d{1,2})(?:\\s+${WD}|\\s*\\(${WD}\\))(?=\\s|$)`), md: (m, mo) => [mo, +m[1]] },
  { re: /(?<!\d)(\d{1,2})\s*일/, md: (m, mo) => [mo, +m[1]] },                                           // 13일
];
const REL: Record<string, number> = { 오늘: 0, 내일: 1, 모레: 2 };

const toDate = (ymd: string) => new Date(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10));
const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const cleanName = (s: string) => s.replace(new RegExp(`\\(${WD}\\)`, 'g'), '')
  .replace(new RegExp(`^\\s*${WD}(?=\\s|$)`), '').replace(/^[\s\-:·,|/~]+|[\s\-:·,|/~]+$/g, '');

export function parseDays(text: string, today: string): ParsedDay[] {
  const base = toDate(today);
  let month = base.getMonth() + 1;
  let year: number | null = null; // 제목 줄에 연도가 있으면 그 해
  const out: ParsedDay[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    let date: Date | null = null;
    let rest = line;
    const rel = line.match(/(오늘|내일|모레)/);
    const hit = PATTERNS.map(p => ({ p, m: line.match(p.re) })).find(x => x.m);
    if (hit) {
      const [mo, d] = hit.p.md(hit.m!, month);
      const y = year ?? base.getFullYear();
      const cand = new Date(y, mo - 1, d);
      // 2월 30일 같은 없는 날은 버린다
      if (mo >= 1 && mo <= 12 && cand.getMonth() === mo - 1 && cand.getDate() === d) {
        // 연도를 모르면 올해로 보고, 60일 넘게 지난 날이면 내년 (학년도가 해를 넘기므로)
        date = year === null && (base.getTime() - cand.getTime()) / 864e5 > 60 ? new Date(y + 1, mo - 1, d) : cand;
      }
      rest = line.replace(hit.m![0], ' ');
    } else if (rel) {
      date = new Date(base.getFullYear(), base.getMonth(), base.getDate() + REL[rel[1]]);
      rest = line.replace(rel[0], ' ');
    } else {
      // "2027년 1월 월중계획" 같은 제목 줄: 아래 줄들의 월(과 연도)만 정한다
      const head = line.match(/(?:(\d{4})\s*년\s*)?(\d{1,2})\s*월(?!\s*\d)/);
      if (head && +head[2] >= 1 && +head[2] <= 12) { month = +head[2]; if (head[1]) year = +head[1]; continue; }
    }
    out.push({ line, name: cleanName(rest), date: date && fmt(date) });
  }
  return out;
}
