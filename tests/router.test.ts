import { test, expect, vi } from 'vitest';
import { parseRoute, startRouter } from '../src/core/router';
import { makeCtx } from './helpers';

const fire = (hash: string) => { location.hash = hash; window.dispatchEvent(new HashChangeEvent('hashchange')); };

test('parseRoute', () => {
  expect(parseRoute('')).toEqual({ name: 'home' });
  expect(parseRoute('#/f/noise')).toEqual({ name: 'feature', id: 'noise' });
  expect(parseRoute('#/settings')).toEqual({ name: 'settings' });
  expect(parseRoute('#/zzz')).toEqual({ name: 'home' });
});

test('feature is loaded lazily and unmounted on route change', async () => {
  const unmount = vi.fn(); const load = vi.fn(async () => ({ mount: () => unmount }));
  const root = document.createElement('div');
  location.hash = '';
  const stop = startRouter(root, makeCtx(), [{ id: 'x', icon: '⭐', title: { ko: 'X', tr: {} }, load }]);
  expect(load).not.toHaveBeenCalled();
  fire('#/f/x');
  await vi.waitFor(() => expect(load).toHaveBeenCalledOnce());
  fire('#/');
  await vi.waitFor(() => expect(unmount).toHaveBeenCalledOnce());
  stop();
});

test('unknown feature id falls back to home', async () => {
  const root = document.createElement('div');
  location.hash = '#/f/nope';
  const stop = startRouter(root, makeCtx(), []);
  await vi.waitFor(() => expect(root.querySelector('.home')).not.toBeNull());
  stop();
});

test('failed lazy load offers reload instead of blank screen', async () => {
  const root = document.createElement('div');
  location.hash = '#/f/x';
  const stop = startRouter(root, makeCtx(), [{ id: 'x', icon: '⭐', title: { ko: 'X', tr: {} }, load: () => Promise.reject(new Error('chunk 404')) }]);
  await vi.waitFor(() => expect(root.textContent).toContain('새 버전이 있어요'));
  expect(root.querySelector('[data-action="reload"]')).not.toBeNull();
  stop();
});
