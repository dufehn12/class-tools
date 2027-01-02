// 이 복제본에만 적용한다. 다른 도구의 후크는 교체하지 않는다.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const directory = resolve(process.argv[2] || 'local');
const hook = execFileSync('git', ['rev-parse', '--git-path', 'hooks/post-commit'], { encoding: 'utf8' }).trim();
const common = execFileSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).trim();
if (resolve(hook) !== resolve(common, 'hooks/post-commit')) {
  throw Error('별도 Git 후크 경로를 사용 중입니다. 이 프로젝트의 post-commit에만 node scripts/offline.mjs --committed 를 연결하세요.');
}
const script = '#!/bin/sh\nnode scripts/offline.mjs --committed\n';
if (existsSync(hook) && readFileSync(hook, 'utf8') !== script) {
  throw Error('기존 post-commit 후크가 있어 중단합니다. 기존 후크에 node scripts/offline.mjs --committed 를 추가하세요.');
}
mkdirSync(directory, { recursive: true });
mkdirSync(dirname(hook), { recursive: true });
if (!existsSync(hook)) writeFileSync(hook, script, { flag: 'wx', mode: 0o755 });
writeFileSync('offline.local.json', JSON.stringify({ directory }, null, 2) + '\n');
console.log('정식 배포 커밋의 HTML 저장 위치 →', directory);
