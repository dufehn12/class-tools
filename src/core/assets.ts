// public의 동적 그림은 이 함수로만 불러온다. 단일 HTML은 빌드할 때 그림을 내장한다.
declare const __CLASS_IMAGES__: Record<string, string>;

export function publicImage(file: string): string {
  if (import.meta.env.MODE !== 'offline') return import.meta.env.BASE_URL + file;
  return __CLASS_IMAGES__[file] ?? '';
}
