// public을 dist로 옮기고, 바뀐 내용에 맞춰 서비스 워커의 버전을 새로 매깁니다.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist'); cpSync('public', 'dist', { recursive: true });
const files = readdirSync('public', { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').slice('public/'.length)).filter(f => !/\.woff2$|^catalog\/|(^|\/)\./.test(f)).sort();
const worker = readFileSync('tools/sw.js', 'utf8'), hash = createHash('sha256').update(worker); for (const f of files) hash.update(f).update(readFileSync('public/' + f));
writeFileSync('dist/sw.js', worker.replace('__LIST__', () => JSON.stringify(files)).replace('__VERSION__', hash.digest('hex').slice(0, 16))); writeFileSync('dist/.nojekyll', '');
console.log(`dist에 ${files.length}개 파일을 준비했어요.`);
