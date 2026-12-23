// 화풍: 화면 전체의 색과 '지금' 칸 모양. 색 값은 src/ui/theme.css의 [data-look]
export interface LookChoice { id: string; name: string; note: string }

export const LOOKS: LookChoice[] = [
  { id: 'scene', name: '그림책 장면', note: '아침·수업·쉬는 시간·점심·하교마다 그림이 바뀌어요' },
  { id: 'crayon', name: '색연필', note: '파스텔 바탕에 손그림 선은 지금 칸에만' },
  { id: 'board', name: '칠판', note: '지금 칸만 짙은 초록이라 멀리서 잘 보여요' },
];

export const DEFAULT_LOOK = 'scene';
export const lookOf = (id: string): string => (LOOKS.some(l => l.id === id) ? id : DEFAULT_LOOK);

export function applyLook(id: string, root: HTMLElement = document.documentElement): void {
  root.dataset.look = lookOf(id);
}
