import { h } from '../core/dom';
import { iconEl } from './icons';

// 작은 그림은 첫 화면의 여러 아이콘이 별도 네트워크 요청을 만들지 않게 묶는다.
const images = import.meta.glob<string>('../assets/tool-art/*.svg', { eager: true, query: '?inline', import: 'default' });

export function toolArt(icon: string, cls = 'icon') {
  const src = images['../assets/tool-art/tool-' + icon + '.svg'];
  if (!src) return iconEl(icon, cls);
  return h('img', { className: cls, alt: '', draggable: false, src });
}
