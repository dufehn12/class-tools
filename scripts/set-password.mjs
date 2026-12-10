// 비밀번호 화면의 비밀번호를 정한다: npm run set-password
// 비밀번호 자체는 저장하지 않고 해시만 src/core/lockHash.ts에 적는다. 비우고 엔터 = 잠금 끄기
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';

const rl = createInterface({ input: process.stdin, output: process.stdout });
const pw = (await rl.question('새 비밀번호 (비우고 엔터 = 잠금 끄기): ')).trim();
rl.close();
const hash = pw ? createHash('sha256').update('class-tools:' + pw).digest('hex') : ''; // src/core/lock.ts와 같은 방식
writeFileSync(new URL('../src/core/lockHash.ts', import.meta.url),
  `// 비밀번호 화면의 비밀번호(해시). \`npm run set-password\`로 바꿔요. 비어 있으면 잠금 없음\nexport const LOCK_HASH = '${hash}';\n`);
console.log(pw ? '비밀번호를 정했어요. 사이트에 올리면 적용돼요.' : '잠금을 껐어요.');
