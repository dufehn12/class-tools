// 웹과 같은 진입점으로 빌드하되 동적 모듈, CSS, 글꼴, 그림까지 한 문서에 넣는다.
import { build } from 'vite';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const mime = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const original = /^mascots\/(?:panda|bunny|otter|chick|bear)\.png$/;

export async function offlineHtml(root = process.cwd()) {
  const read = file => readFileSync(join(root, file));
  const data = file => {
    const type = mime[extname(file)];
    if (!type) throw Error('Unknown offline asset: ' + file);
    const fileBytes = read('public/' + file);
    const bytes = type === 'image/svg+xml' ? Buffer.from(fileBytes.toString().replaceAll('\r\n', '\n')) : fileBytes;
    return 'data:' + type + ';base64,' + bytes.toString('base64');
  };
  const images = {};
  for (const dir of ['mascots', 'noise', 'pick', 'pics']) {
    for (const name of readdirSync(join(root, 'public', dir)).sort()) {
      const file = dir + '/' + name;
      if (!original.test(file)) images[file] = data(file);
    }
  }

  const { output } = await build({
    root, configFile: false, mode: 'offline', base: '/', logLevel: 'warn',
    build: {
      write: false, copyPublicDir: false, cssCodeSplit: false, modulePreload: false,
      assetsInlineLimit: () => true,
      rolldownOptions: {
        input: join(root, 'src/main.ts'),
        output: { format: 'es', codeSplitting: false },
      },
    },
  });
  const chunks = output.filter(o => o.type === 'chunk');
  const styles = output.filter(o => o.fileName.endsWith('.css'));
  if (output.length !== 2 || chunks.length !== 1 || styles.length !== 1 ||
      chunks[0].imports.length || chunks[0].dynamicImports.length) {
    throw Error('Single-file build has external files: ' + output.map(x => x.fileName));
  }
  const css = String(styles[0].source).replace(/url\((["']?)(?!data:|#)(\/[^)"']+)\1\)/g,
    (_, quote, path) => 'url("' + data(path.slice(1)) + '")');
  const js = 'const __CLASS_IMAGES__=' + JSON.stringify(images) + ';\n' + chunks[0].code;
  const html = read('index.html').toString().replaceAll('\r\n','\n')
    .replace(/<!-- web:start -->[\s\S]*?<!-- web:end -->/, '')
    .replace('href="icons/icon-192.png"', () => 'href="' + data('icons/icon-192.png') + '"')
    .replace('</head>', () => '<style>' + css + '</style></head>')
    .replace('<script type="module" src="/src/main.ts"></script>',
      () => '<script type="module">' + js.replace(/<\/script/gi, '<\\/script') + '</script>');
  if (!html.includes('<script type="module">const __CLASS_IMAGES__=') || /<(script|link)\b[^>]*\s(src|href)="(?!data:)/i.test(html)
    || /url\((?!["']?(?:data:|#))/.test(css) || /<\/style/i.test(css)) {
    throw Error('Offline page still depends on a separate resource. Check index.html and CSS.');
  }
  return html;
}

// 조각 커밋일 때도 작업 폴더의 미커밋 파일이 로컬 배포본에 섞이지 않게 한다.
async function committedHtml() {
  const snapshot = mkdtempSync(resolve('.offline-'));
  try {
    const archive = execFileSync('git', ['archive', 'HEAD', 'index.html', 'package.json', 'public', 'src'], { maxBuffer: 128 * 1024 * 1024 });
    // 경로를 인수로 넘기면 Git Bash의 tar가 C:를 원격 주소로 읽어 실패한다.
    execFileSync('tar', ['-xf', '-'], { input: archive, cwd: snapshot });
    return await offlineHtml(snapshot);
  } finally {
    rmSync(snapshot, { recursive: true, force: true });
  }
}

function save(dir, name, html) {
  mkdirSync(dir, { recursive: true });
  const target = join(dir, name);
  const tmp = target + '.' + process.pid + '.tmp';
  writeFileSync(tmp, html, { flag: 'wx' });
  try { renameSync(tmp, target); }
  finally { rmSync(tmp, { force: true }); }
  console.log('Offline HTML (' + (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MiB) → ' + target);
}

// 공유 폴더의 수업용 HTML은 GitHub main에 올라간 커밋으로만 바꾼다. 개발 중인 화면이 교실에 나가지 않게 한다.
function isDeployed() {
  const sha = ref => execFileSync('git', ['rev-parse', '--verify', '--quiet', ref], { encoding: 'utf8' }).trim();
  try { return sha('HEAD') === sha('refs/remotes/origin/main'); }
  catch { return false; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const committed = process.argv.includes('--committed');
  const shared = !process.env.CI && existsSync('offline.local.json')
    ? JSON.parse(readFileSync('offline.local.json', 'utf8')).directory : null;
  const publish = shared && committed && isDeployed();
  if (shared && committed && !publish) {
    console.log('정식 배포된 커밋(origin/main)이 아니어서 공유 HTML을 그대로 둡니다.');
  } else {
    const html = await (committed ? committedHtml() : offlineHtml());
    if (!committed) save('dist', 'offline.html', html);
    if (publish) save(shared, '수업도구.html', html);
    else if (!shared && !process.env.CI) save('local', '수업도구.html', html);
  }
}
