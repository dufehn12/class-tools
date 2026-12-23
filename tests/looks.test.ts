import { expect, test } from 'vitest';
import { LOOKS, applyLook } from '../src/data/looks';
import { importSettings } from '../src/core/storage';
import settings from '../src/settings';
import { makeCtx } from './helpers';

test('applyLook marks the page and falls back for an unknown id', () => {
  const root = document.createElement('div');
  applyLook('board', root);
  expect(root.dataset.look).toBe('board');
  applyLook('nope', root);
  expect(root.dataset.look).toBe('scene');
});

test('old settings file without a look gets the default look', () => {
  expect(importSettings(JSON.stringify({ app: 'class-tools', version: 1 })).look).toBe('scene');
});

test('settings offers every look and saves the chosen one', () => {
  const ctx = makeCtx();
  const el = document.createElement('div');
  document.body.append(el);
  settings.mount(el, ctx);
  const cards = () => [...el.querySelectorAll<HTMLButtonElement>('[data-look-id]')];
  expect(cards().map(c => c.dataset.lookId)).toEqual(LOOKS.map(l => l.id));
  el.querySelector<HTMLButtonElement>('[data-look-id="crayon"]')!.click();
  expect(ctx.store.get().look).toBe('crayon');
  expect(cards().filter(c => c.getAttribute('aria-pressed') === 'true').map(c => c.dataset.lookId)).toEqual(['crayon']);
});
