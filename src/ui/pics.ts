import { publicImage } from '../core/assets';
// 과목은 묶어서, 날씨와 목소리는 public/pics에서 불러온다. 글자를 대신하지 않고 늘 글자와 함께 쓴다.
import { h } from '../core/dom';
import type { WeatherKind } from './icons';

// 과목 id → 그림. 2학년 통합교과 책은 표지 기호로 구별한다. 교사가 직접 넣은 과목은 그림이 없다
const SUBJECT_PIC: Record<string, string> = {
  korean: 'korean', 'korean-act': 'korean', math: 'math', 'math-work': 'math',
  social: 'social', 'social-atlas': 'social', science: 'science', 'science-lab': 'science',
  english: 'english', ethics: 'ethics', music: 'music', art: 'art', pe: 'pe', practical: 'practical', activity: 'activity',
  ...Object.fromEntries(['school', 'people', 'country', 'explore', 'day', 'promise', 'imagine', 'story'].map(id => [id, 'theme'])),
  me: 'me', nature: 'theme', village: 'village', world: 'world', season: 'season', figure: 'figure', things: 'things', memory: 'memory',
};

// 못 불러오면 spare(없으면 아무것도 없음)로 바뀌어 깨진 그림이 보이지 않는다
const subjects = import.meta.glob<string>('../assets/subjects/*.svg', { eager: true, query: '?inline', import: 'default' });
function pic(file: string, cls: string, spare?: () => Element): HTMLImageElement {
  const src = subjects['../assets/subjects/' + file + '.svg'] ?? publicImage('pics/' + file + '.svg');
  const img = h('img', { className: `pic ${cls}`, src, dataset: { picture: file }, alt: '', draggable: false });
  img.addEventListener('error', () => { if (spare) img.replaceWith(spare()); else img.remove(); }, { once: true });
  return img;
}

export const subjectPic = (id: string | null | undefined, spare?: () => Element): HTMLImageElement | null =>
  id && Object.hasOwn(SUBJECT_PIC, id) ? pic(`subj-${SUBJECT_PIC[id]}`, 'subj-pic', spare) : null;
export const voicePic = (level: number) => pic(`voice-${level}`, 'voice-pic');
export const weatherPic = (kind: WeatherKind, spare: () => Element) => pic(`wx-${kind}`, 'wx-pic', spare);
export const dustPic = (grade: number, spare: () => Element) => pic(`dust-${grade}`, 'dust-pic', spare);
