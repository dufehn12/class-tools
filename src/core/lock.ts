// 비밀번호 화면: 주소를 우연히 연 사람을 막는 가벼운 잠금. 한 번 열면 그 브라우저는 계속 열려 있다.
// 비밀번호를 바꾸면(해시가 바뀌면) 모든 브라우저가 다시 잠긴다.
import { h } from './dom';
import { mascotSvg, mascotFor } from '../ui/mascots';
import { LOCK_HASH } from './lockHash';
import './lock.css';

const KEY = 'ct-unlocked';
const SALT = 'class-tools:'; // scripts/set-password.mjs와 같아야 함

export async function hashPassword(pw: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SALT + pw.trim()));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export const isUnlocked = (hash = LOCK_HASH) => !hash || localStorage.getItem(KEY) === hash;

export function showLock(root: HTMLElement, onOpen: () => void, hash = LOCK_HASH): void {
  const art = document.createElement('template');
  art.innerHTML = mascotSvg(mascotFor('daily', new Date()), { expr: 'peek', cls: 'lock-mascot' });
  const input = h('input', { type: 'password', className: 'lock-input', placeholder: '비밀번호', autocomplete: 'current-password' });
  input.setAttribute('aria-label', '비밀번호');
  const msg = h('p', { className: 'lock-msg' });
  msg.setAttribute('role', 'alert');
  const form = h('form', { className: 'lock-card hand' },
    art.content.firstElementChild!, h('h1', { className: 'lock-title' }, '수업 도구'),
    input, h('button', { className: 'btn primary lock-open', type: 'submit' }, '열기'), msg);
  form.onsubmit = async e => {
    e.preventDefault();
    if (await hashPassword(input.value) === hash) {
      localStorage.setItem(KEY, hash);
      root.replaceChildren();
      onOpen();
    } else {
      msg.textContent = '비밀번호가 달라요';
      input.select();
    }
  };
  root.replaceChildren(h('div', { className: 'lock' }, form));
  input.focus();
}
