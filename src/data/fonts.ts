// 아이들 화면에 쓰는 글꼴. 글꼴 파일은 src/assets/fonts/, @font-face는 src/fonts.css
// 고른 글꼴 파일만 내려받는다(브라우저는 화면에 쓰인 글꼴만 받음).
export interface FontChoice { id: string; name: string; family: string; note: string }

const FALLBACK = '"Malgun Gothic", "Segoe UI", sans-serif';

export const FONTS: FontChoice[] = [
  { id: 'nanum-round', name: '나눔스퀘어라운드', family: 'CT NanumRound', note: '둥글고 또렷해요 (기본)' },
  { id: 'allimjang', name: '학교안심 알림장', family: 'CT Allimjang', note: '교과서처럼 바른 글씨' },
  { id: 'jua', name: '배민 주아', family: 'CT Jua', note: '동글동글 귀여워요' },
  { id: 'ssurround', name: '카페24 써라운드', family: 'CT Ssurround', note: '굵고 통통해요' },
  { id: 'jalnan', name: '잘난체', family: 'CT Jalnan', note: '아주 굵은 제목 글씨' },
  { id: 'chilpan', name: '학교안심 칠판지우개', family: 'CT Chilpan', note: '칠판에 쓴 손글씨' },
  { id: 'hyunok', name: '강원교육 현옥샘', family: 'CT Hyunok', note: '선생님 손글씨 느낌' },
  { id: 'bandal', name: '학교안심 반달', family: 'CT Bandal', note: '가늘고 단정한 손글씨' },
  { id: 'system', name: '맑은 고딕', family: '', note: '윈도우 기본 글꼴' },
];

export const DEFAULT_FONT = 'nanum-round';

export function fontStack(id: string): string {
  const f = FONTS.find(x => x.id === id) ?? FONTS.find(x => x.id === DEFAULT_FONT)!;
  return f.family ? `"${f.family}", ${FALLBACK}` : FALLBACK;
}

export function applyFont(id: string, root: HTMLElement = document.documentElement): void {
  root.style.setProperty('--app-font', fontStack(id));
  root.dataset.font = id;
}
