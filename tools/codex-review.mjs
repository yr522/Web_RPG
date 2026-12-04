// 코덱스 리뷰 1회: Claude 가 임의로 정한 것 + 이번 변경(diff).
//   node tools/codex-review.mjs <임의로_정한_것.md> [기준 브랜치=origin/main]
// 먼저 커밋한 뒤 실행한다.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const MAX_DIFF = 120_000; // 토큰 절약
const [notesFile, base = 'origin/main'] = process.argv.slice(2);
if (!notesFile) { console.error('사용법: codex-review.mjs <임의로_정한_것.md> [기준]'); process.exit(1); }

const git = spawnSync('git', ['diff', `${base}...HEAD`, '--', '.', ':!package-lock.json'], { encoding: 'utf8', maxBuffer: 1 << 28 });
if (git.status !== 0) { console.error(git.stderr); process.exit(1); }
const diff = git.stdout.length > MAX_DIFF ? `${git.stdout.slice(0, MAX_DIFF)}\n(이하 생략)` : git.stdout;

if (git.stdout.length > MAX_DIFF) console.log(`주의: diff 가 길어 앞 ${MAX_DIFF}자만 검토함 (전체 ${git.stdout.length}자)`);

const request = `2인 개발 웹게임 RPG의 변경 사항을 한 번 검토해줘. 파일은 고치지 말고, 아래에 붙인 내용만 보고 답해.
1) "임의로 정한 것" 하나하나: 괜찮은지 / 바꾸면 좋은지와 이유 한 줄
2) diff 에서 실제로 문제가 되는 버그 (확실한 것만, 최대 5개)
한국어 반말로 짧게. 칭찬·요약은 빼.

## 임의로 정한 것
${readFileSync(notesFile, 'utf8')}

## diff
${diff}
`;

const work = mkdtempSync(join(tmpdir(), 'review-'));
const answer = join(work, 'review.md');
const codex = process.platform === 'win32'
  ? [process.execPath, [join(process.env.APPDATA, 'npm/node_modules/@openai/codex/bin/codex.js')]]
  : ['codex', []];
const run = spawnSync(codex[0], [...codex[1], 'exec', '--skip-git-repo-check', '-c', 'model_reasoning_effort=medium', '-s', 'read-only', '-C', work, '-o', answer, '-'],
  { input: request, encoding: 'utf8', timeout: 540_000, maxBuffer: 1 << 26 });
try {
  console.log(readFileSync(answer, 'utf8'));
} catch {
  console.error(`리뷰 실패\n${(run.stderr ?? '').slice(-2000)}`);
  process.exit(1);
}
