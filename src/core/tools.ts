// 도구별 저장값. 설정과 함께 저장·백업된다. 저장된 값은 믿을 수 없으니 parse가 모양을 검사하고 기본값을 채운다.
import type { AppContext } from './registry';

export function readTool<T>(ctx: AppContext, id: string, parse: (raw: unknown) => T): T {
  const raw = ctx.store.get().tools[id];
  return parse(raw === undefined ? undefined : structuredClone(raw));
}

export function writeTool(ctx: AppContext, id: string, value: unknown): void {
  ctx.store.update(s => { s.tools[id] = structuredClone(value); });
}

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
