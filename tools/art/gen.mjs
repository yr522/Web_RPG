// 코덱스(ChatGPT 로그인)로 그림을 뽑아 assets/ 에 저장한다.
//   node tools/art/gen.mjs <bg|portrait|outfit|monster> <저장 경로.png> "<무엇을 그릴지>" --for "<용도>" [--ref 그림.png] [--force]
// 보낸 프롬프트는 document/이미지_프롬프트_기록.txt 에 쌓인다
// 배경의 땅 줄이 어긋나면, 뽑아 둔 원본으로 다시 맞춘다 (새로 안 뽑음):
//   node tools/art/gen.mjs bg <저장 경로.png> --raw <원본.png> --ground <원본에서 땅 줄 y> --force
import { spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync,existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const GROUND_Y = 819; // CLAUDE.md 배경 규격
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
// "- 청년의 여성 …" 처럼 '- ' 로 시작하는 설명이 옵션으로 읽히지 않게
const MARK = '\u0001';
const { values: opt, positionals: rawPositionals } = parseArgs({
  args: process.argv.slice(2).map(a => (a.startsWith('- ') ? MARK + a : a)),
  allowPositionals: true,
  options: {
    ref: { type: 'string', multiple: true },
    raw: { type: 'string' },
    ground: { type: 'string' },
    width: { type: 'string' },
    for: { type: 'string' },
    force: { type: 'boolean' },
  },
});
const [kind, out, subject] = rawPositionals.map(a => (a.startsWith(MARK) ? a.slice(1) : a));
const spec = JSON.parse(readFileSync(join(root, 'tools/art/prompts.json'), 'utf8'))[kind];
const fail = msg => { console.error(msg); process.exit(1); };
if (!spec?.prompt || !out || (!subject && !opt.raw)) fail('사용법: gen.mjs <bg|portrait|outfit|monster> <저장.png> "<설명>"');
const target = resolve(root, out);
if (existsSync(target) && !opt.force) fail(`이미 있는 파일: ${out} (덮으려면 --force)`);

const imageDir = join(process.env.CODEX_HOME ?? join(homedir(), '.codex'), 'generated_images');
const listImages = () => existsSync(imageDir)
  ? readdirSync(imageDir, { recursive: true }).filter(f => /\.(png|webp|jpe?g)$/i.test(f)).map(f => join(imageDir, f))
  : [];

function generate() {
  const codex = process.platform === 'win32'
    ? [process.execPath, [join(process.env.APPDATA, 'npm/node_modules/@openai/codex/bin/codex.js')]]
    : ['codex', []];
  const refs = (opt.ref ?? spec.refs ?? []).map(r => resolve(root, r)).filter(existsSync);
  const work = mkdtempSync(join(tmpdir(), 'art-'));
  const before = new Set(listImages());
  const prompt = spec.prompt
    .replace('{ref}', () => (refs.length ? spec.refPrompt ?? '' : ''))
    .replace('{subject}', () => subject);
  // 유저용 기록: 보낸 프롬프트 전문 (정리 안 하고 쌓기만)
  const today = new Date().toLocaleDateString('sv-SE');
  appendFileSync(join(root, 'document/이미지_프롬프트_기록.txt'),
    `- ${today}\n- ${opt.for ?? `${kind} → ${out}`}\n- "${prompt}"\n\n---\n\n`);
  const request = `Use the built-in image generation tool to create exactly one image from the request below, then stop. Do not write or edit any files. Do not open, view or inspect the generated image afterwards, and keep the reply to the saved file path only.\n\n${prompt}\n`;
  const args = [...codex[1], 'exec', '--skip-git-repo-check', '-s', 'read-only', '-C', work,
    ...refs.flatMap(r => ['-i', r]), '-'];
  const run = spawnSync(codex[0], args, { input: request, encoding: 'utf8', timeout: 540_000, maxBuffer: 1 << 26 });
  const made = listImages().filter(f => !before.has(f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  if (!made.length) fail(`그림이 안 나옴\n${(run.stdout ?? '').slice(-1500)}\n${(run.stderr ?? '').slice(-1500)}`);
  const raw = join(work, 'raw.png');
  copyFileSync(made[0], raw);
  return raw;
}

const raw = opt.raw ? resolve(opt.raw) : generate();
mkdirSync(dirname(target), { recursive: true });
const meta = await sharp(raw).metadata();

if (spec.height) {
  // 높이 1080 에 맞추고 가로는 그림대로 (최소 1920, --width 를 주면 그 폭으로 자름).
  // 땅 줄 위치(--ground)를 알면 그 줄이 819 에 오게 맞춘다
  const H = spec.height;
  const ground = opt.ground ? Number(opt.ground) : null;
  let scale = H / meta.height;
  if (ground) scale = Math.max(scale, GROUND_Y / ground, (H - GROUND_Y) / (meta.height - ground));
  const W = opt.width ? Number(opt.width) : Math.max(spec.minWidth, Math.floor(meta.width * scale));
  scale = Math.max(scale, W / meta.width);
  const w = Math.ceil(meta.width * scale);
  const h = Math.ceil(meta.height * scale);
  const top = ground ? Math.min(Math.max(Math.round(ground * scale) - GROUND_Y, 0), h - H) : Math.floor((h - H) / 2);
  const resized = await sharp(raw).resize(w, h).toBuffer();
  await sharp(resized).extract({ left: Math.floor((w - W) / 2), top, width: W, height: H }).png().toFile(target);
} else if (spec.size) {
  await sharp(raw).resize(spec.size, spec.size, { fit: 'cover' }).png().toFile(target);
} else {
  await sharp(raw).png().toFile(target);
}

const result = await sharp(target).metadata();
console.log(`저장: ${out} (${result.width}x${result.height})`);
console.log(`원본: ${raw} (${meta.width}x${meta.height})`);
if (spec.transparent) {
  const alpha = result.hasAlpha ? (await sharp(target).stats()).channels[3].min : 255;
  if (alpha > 0) console.log('경고: 투명 배경이 아님 — 다시 뽑아야 함');
}
