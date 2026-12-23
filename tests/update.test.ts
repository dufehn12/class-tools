import { afterEach, expect, test, vi } from 'vitest';
import { reloadOnUpdate } from '../src/core/update';

const fakeSw = (controller: unknown) => Object.assign(new EventTarget(), { controller }) as unknown as ServiceWorkerContainer;
const go = (hash: string) => { location.hash = hash; window.dispatchEvent(new Event('hashchange')); };
afterEach(() => { location.hash = ''; });

test('reloads once on the home screen when a new version takes over', () => {
  const sw = fakeSw({}), reload = vi.fn();
  reloadOnUpdate(sw, reload);
  sw.dispatchEvent(new Event('controllerchange'));
  go('#/');
  expect(reload).toHaveBeenCalledTimes(1);
});

test('waits while a tool is open, then reloads back on the home screen', () => {
  location.hash = '#/f/board';
  const sw = fakeSw({}), reload = vi.fn();
  reloadOnUpdate(sw, reload);
  sw.dispatchEvent(new Event('controllerchange'));
  expect(reload).not.toHaveBeenCalled();
  go('#/');
  expect(reload).toHaveBeenCalledTimes(1);
});

test('first visit does not reload', () => {
  const sw = fakeSw(null), reload = vi.fn();
  reloadOnUpdate(sw, reload);
  sw.dispatchEvent(new Event('controllerchange'));
  expect(reload).not.toHaveBeenCalled();
});
