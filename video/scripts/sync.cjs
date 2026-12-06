// 저장소의 캡처·글꼴을 video/public 으로 복사한다. (video/public 은 커밋하지 않는다)
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', '..'), pub = path.resolve(__dirname, '..', 'public');
const data = require('./assets-list.cjs');
fs.rmSync(pub, { recursive: true, force: true });
for (const rel of data.screenshots) copy('screenshots/' + rel, 'screenshots/' + rel);
for (const f of ['app-example', 'trailer-exams', 'trailer-performance', 'trailer-materials']) copy('video/assets/' + f + '.png', 'screenshots/' + f + '.png');
for (const f of fs.readdirSync(path.join(root, 'assets', 'fonts'))) {
  if (/\.(woff2|css)$/.test(f)) copy('assets/fonts/' + f, 'fonts/' + f);
}
function copy(from, to) {
  const src = path.join(root, from), dst = path.join(pub, to);
  if (!fs.existsSync(src)) { console.error('없는 파일: ' + from); process.exit(1); }
  fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst);
}
console.log('복사 완료: 캡처 ' + data.screenshots.length + '장 + 글꼴');
