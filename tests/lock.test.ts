import { test, expect, beforeEach, vi } from 'vitest';
import { hashPassword, isUnlocked, showLock } from '../src/core/lock';

beforeEach(() => { localStorage.clear(); document.body.innerHTML = ''; });

const submit = (form: HTMLFormElement) => form.dispatchEvent(new Event('submit', { cancelable: true }));

test('no password set means no lock', () => {
  expect(isUnlocked('')).toBe(true);
});

test('browser hash matches the set-password script hash', async () => {
  // scripts/set-password.mjs에 '사과 123'을 넣었을 때 나온 값
  expect(await hashPassword(' 사과 123 ')).toBe('5ae8354588eb143cbaf93f91da19a055d88a6f18b74a2c2298409b8e55a42793');
});

test('wrong password stays locked, right one opens and is remembered', async () => {
  const hash = await hashPassword('사과123');
  expect(isUnlocked(hash)).toBe(false);
  const root = document.body.appendChild(document.createElement('div'));
  const open = vi.fn();
  showLock(root, open, hash);
  const input = root.querySelector('input')!;
  const form = root.querySelector('form')!;

  input.value = '틀림';
  submit(form);
  await vi.waitFor(() => expect(root.textContent).toContain('비밀번호가 달라요'));
  expect(open).not.toHaveBeenCalled();

  input.value = '사과123';
  submit(form);
  await vi.waitFor(() => expect(open).toHaveBeenCalledOnce());
  expect(root.querySelector('form')).toBeNull();
  expect(isUnlocked(hash)).toBe(true);
});

test('changing the password locks every browser again', async () => {
  showLock(document.body, () => {}, await hashPassword('old'));
  localStorage.setItem('ct-unlocked', await hashPassword('old'));
  expect(isUnlocked(await hashPassword('new'))).toBe(false);
});
