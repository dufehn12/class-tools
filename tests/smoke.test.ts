import { test, expect } from 'vitest';
test('jsdom works', () => { expect(document.createElement('div').tagName).toBe('DIV'); });
