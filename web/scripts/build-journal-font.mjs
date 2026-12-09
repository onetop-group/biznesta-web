/**
 * JOURNAL 본문용 보조 글꼴.
 *
 * 사이트 글꼴(pretendard-subset.woff2)은 src/** 에 적힌 글자만 담는다. 저널 글은
 * 관리자 화면에서 새로 쓰이므로 그 안에 없는 한글이 반드시 나온다. 그 글자만
 * 시스템 글꼴로 바뀌어 보이지 않도록, 자주 쓰는 한글 2,350자(KS X 1001 완성형)와
 * 기본 문장부호를 담은 보조 글꼴을 따로 만든다.
 *
 * 저널 화면의 font-family 에서 사이트 글꼴 다음 순서로만 쓰인다 — 브라우저는
 * 사이트 글꼴에 없는 글자가 실제로 나올 때만 이 파일을 받는다.
 *
 *   node scripts/build-journal-font.mjs
 *
 * Input : fonts-src/PretendardVariable.woff2
 * Output: public/fonts/pretendard-ksx.woff2
 */
import { readFileSync, writeFileSync } from 'node:fs';
import subsetFont from 'subset-font';

const chars = new Set();
for (let c = 0x20; c <= 0x7e; c++) chars.add(String.fromCharCode(c));
for (const c of '···—–…“”‘’「」『』〈〉《》→←↑↓·※©®℃㎡±×÷≤≥∙•○●◎△▲▽▼□■☆★①②③④⑤⑥⑦⑧⑨⑩') chars.add(c);

/* KS X 1001 완성형 한글: EUC-KR 0xB0A1 ~ 0xC8FE */
const dec = new TextDecoder('euc-kr');
for (let hi = 0xb0; hi <= 0xc8; hi++) {
  for (let lo = 0xa1; lo <= 0xfe; lo++) {
    const s = dec.decode(new Uint8Array([hi, lo]));
    if (s && s !== '�') chars.add(s);
  }
}
/* 한글 자모 */
for (let c = 0x3131; c <= 0x318e; c++) chars.add(String.fromCharCode(c));

const text = [...chars].join('');
const out = await subsetFont(readFileSync('fonts-src/PretendardVariable.woff2'), text, {
  targetFormat: 'woff2',
  variationAxes: { wght: { min: 300, max: 900 } },
});
writeFileSync('public/fonts/pretendard-ksx.woff2', out);
console.log(`glyphs ${chars.size} · ${(out.length / 1024).toFixed(0)} KB → public/fonts/pretendard-ksx.woff2`);
