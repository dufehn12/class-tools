import { test, expect } from 'vitest';
import { FONTS, fontStack, applyFont } from '../src/data/fonts';
import { importSettings } from '../src/core/storage';

test('every font has a unique id', () => {
  expect(new Set(FONTS.map(f => f.id)).size).toBe(FONTS.length);
});

test('unknown font id falls back to the default font', () => {
  expect(fontStack('nope')).toBe(fontStack('nanum-round'));
  expect(fontStack('jua')).toContain('"CT Jua"');
  expect(fontStack('system')).toContain('Malgun Gothic');
});

test('applyFont sets the --app-font variable', () => {
  const root = document.createElement('div');
  applyFont('bandal', root);
  expect(root.style.getPropertyValue('--app-font')).toContain('CT Bandal');
});

test('old settings file without font gets the default font', () => {
  const s = importSettings(JSON.stringify({ app: 'class-tools', version: 1 }));
  expect(s.font).toBe('nanum-round');
});
