// 한 줄에 하나씩 적은 목록과 저장된 글 목록을 안전하게 읽는다 (받아쓰기·초성 퀴즈·빙고가 함께 쓴다)
export const cleanText = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max).trim() : '');

export function cleanList(v: unknown, maxLen: number, maxCount: number): string[] {
  return (Array.isArray(v) ? v : []).map(x => cleanText(x, maxLen)).filter(Boolean).slice(0, maxCount);
}

// "1. 나비가 날아요", "2) …" 처럼 앞에 붙은 번호는 뗀다
export const splitLines = (text: string, maxLen: number, maxCount: number) =>
  cleanList(text.split(/\r?\n/).map(l => l.replace(/^\s*\d{1,2}\s*[.)]\s*/, '')), maxLen, maxCount);

export const splitWords = (text: string, maxLen: number, maxCount: number) =>
  [...new Set(cleanList(text.split(/[\r\n,\t]+/), maxLen, maxCount * 2))].slice(0, maxCount);
