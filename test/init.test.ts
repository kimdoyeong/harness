import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import {
  CODEX_SKILL_DEST,
  hasHarnessMark,
  init,
  ORCHESTRATION_DEST,
  SKILL_DEST,
  stripClaudeBlocks,
  WriteError,
  type InitResult,
} from '../src/init.ts';
import { AGENTS_MD, extractStatusTemplate } from '../src/templates.ts';
import {
  FAKE_ORCHESTRATION,
  fakeOrchestration,
  fakeSource,
  hashes,
  realOrchestrationDir,
  realSkillDir,
  repoRoot,
  tmpDir,
} from './helpers.ts';

const skillResults = (results: InitResult[]) => results.filter((r) => r.path.startsWith(SKILL_DEST));

const BLOCKED = '# skill\n\nbefore\n<!-- claude-code -->\nclaude only\n<!-- /claude-code -->\nafter\n\n<!-- claude-code -->\nmore\n\n<!-- /claude-code -->\nend\n';
const STRIPPED = '# skill\n\nbefore\nafter\n\nend\n';

function blockedSource(t: TestContext): string {
  const source = fakeSource(t);
  fs.writeFileSync(path.join(source, 'SKILL.md'), BLOCKED);
  fs.writeFileSync(path.join(source, 'notes.txt'), BLOCKED);
  return source;
}

const read = (dir: string, file: string) => fs.readFileSync(path.join(dir, file), 'utf8');

test('R1: 빈 대상에 원본의 모든 스킬 파일을 같은 내용으로 만든다', (t) => {
  const source = fakeSource(t);
  fs.mkdirSync(path.join(source, 'nested'));
  fs.writeFileSync(path.join(source, 'nested/extra.md'), 'extra\n');
  const target = tmpDir(t, 'target');

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(hashes(path.join(target, SKILL_DEST)), hashes(source));
  assert.deepEqual(skillResults(results), [
    { path: `${SKILL_DEST}/SKILL.md`, status: 'created' },
    { path: `${SKILL_DEST}/nested/extra.md`, status: 'created' },
    { path: `${SKILL_DEST}/templates.md`, status: 'created' },
  ]);
});

test('R1, R32: Claude Code용에는 원본 그대로, Codex용에는 .md의 Claude Code 블록만 빼고 만든다', (t) => {
  const source = blockedSource(t);
  const target = tmpDir(t, 'target');

  init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(hashes(path.join(target, SKILL_DEST)), hashes(source));
  const codex = path.join(target, CODEX_SKILL_DEST);
  assert.deepEqual(Object.keys(hashes(codex)).sort(), Object.keys(hashes(source)).sort());
  assert.equal(read(codex, 'SKILL.md'), STRIPPED);
  assert.equal(read(codex, 'notes.txt'), BLOCKED);
  assert.equal(read(codex, 'templates.md'), read(source, 'templates.md'));
});

test('R32: CRLF 줄바꿈도 블록만 빼고 줄바꿈은 그대로 둔다', () => {
  const crlf = (text: string) => text.replaceAll('\n', '\r\n');
  assert.equal(stripClaudeBlocks('SKILL.md', Buffer.from(crlf(BLOCKED))).toString('utf8'), crlf(STRIPPED));
});

test('R32: 섞인 줄바꿈으로 된 블록만 빼고 나머지 바이트는 그대로 설치한다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  const before = Buffer.from('before\xff\r\n', 'latin1');
  const block = Buffer.from('<!-- claude-code -->\rclaude only\n<!-- /claude-code -->\r', 'latin1');
  const after = Buffer.from('after\x80\rend\xfe', 'latin1');
  const original = Buffer.concat([before, block, after]);
  fs.writeFileSync(path.join(source, 'SKILL.md'), original);

  init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(fs.readFileSync(path.join(target, SKILL_DEST, 'SKILL.md')), original);
  assert.deepEqual(fs.readFileSync(path.join(target, CODEX_SKILL_DEST, 'SKILL.md')), Buffer.concat([before, after]));
});

test('R32: 표시가 없거나 줄 전체가 표시가 아니면 원본을 그대로 돌려준다', () => {
  const plain = Buffer.from('# skill\n  <!-- claude-code -->\n<!-- claude-code --> 설명\n');
  assert.equal(stripClaudeBlocks('SKILL.md', plain), plain);
});

const UNBALANCED: [string, string][] = [
  ['닫히지 않음', '# skill\n<!-- claude-code -->\nclaude only\n'],
  ['여는 줄 없이 닫음', '# skill\n<!-- /claude-code -->\n'],
  ['블록 안에서 다시 엶', '<!-- claude-code -->\n<!-- claude-code -->\n<!-- /claude-code -->\n'],
];

for (const [name, content] of UNBALANCED) {
  test(`R32: 표시의 짝이 맞지 않으면(${name}) 아무 파일도 쓰지 않고 오류로 끝난다`, (t) => {
    const source = fakeSource(t);
    fs.writeFileSync(path.join(source, 'SKILL.md'), content);
    const target = tmpDir(t, 'target');

    assert.throws(() => init({ targetDir: target, skillSourceDir: source }), {
      message: '원본 SKILL.md의 claude-code 표시가 짝이 맞지 않습니다.',
    });
    assert.deepEqual(fs.readdirSync(target), []);
  });
}

test('R4, R32: 다시 실행하면 Codex용은 unchanged이고, 대상에서 고친 Codex용은 블록을 뺀 내용으로 돌아온다', (t) => {
  const source = blockedSource(t);
  const target = tmpDir(t, 'target');
  init({ targetDir: target, skillSourceDir: source });

  const again = init({ targetDir: target, skillSourceDir: source });
  assert.deepEqual(again.slice(0, 6).map((r) => r.status), Array(6).fill('unchanged'));

  fs.writeFileSync(path.join(target, CODEX_SKILL_DEST, 'SKILL.md'), BLOCKED);
  const fixed = init({ targetDir: target, skillSourceDir: source });
  assert.deepEqual(fixed[3], { path: `${CODEX_SKILL_DEST}/SKILL.md`, status: 'updated' });
  assert.equal(read(path.join(target, CODEX_SKILL_DEST), 'SKILL.md'), STRIPPED);
});

test('R8, R32: 원본을 품은 대상에 블록을 뺀 Codex용이 있으면 두 폴더 모두 unchanged다', (t) => {
  const target = tmpDir(t, 'target');
  const source = path.join(target, SKILL_DEST);
  const codex = path.join(target, CODEX_SKILL_DEST);
  for (const dir of [source, codex]) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'templates.md'), fs.readFileSync(path.join(realSkillDir, 'templates.md')));
  }
  fs.writeFileSync(path.join(source, 'SKILL.md'), BLOCKED);
  fs.writeFileSync(path.join(codex, 'SKILL.md'), STRIPPED);
  const before = { claude: hashes(source), codex: hashes(codex) };

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual({ claude: hashes(source), codex: hashes(codex) }, before);
  assert.deepEqual(results.slice(0, 4).map((r) => r.status), Array(4).fill('unchanged'));
});

test('R32: Codex용의 상위 폴더가 Claude Code용을 가리키면 원본을 그대로 둔다', (t) => {
  const target = tmpDir(t, 'target');
  const source = path.join(target, SKILL_DEST);
  fs.mkdirSync(source, { recursive: true });
  fs.copyFileSync(path.join(realSkillDir, 'templates.md'), path.join(source, 'templates.md'));
  fs.writeFileSync(path.join(source, 'SKILL.md'), BLOCKED);
  fs.symlinkSync('.claude', path.join(target, '.agents'));
  const before = hashes(source);

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(hashes(source), before);
  assert.deepEqual(results.filter((r) => r.path.startsWith(CODEX_SKILL_DEST)), [
    { path: `${CODEX_SKILL_DEST}/`, status: 'skipped', note: 'Claude Code용과 같은 폴더' },
  ]);
  assert.equal(read(path.join(target, CODEX_SKILL_DEST), 'SKILL.md'), BLOCKED);
  assert.ok(results.some((r) => r.path === 'AGENTS.md' && r.status === 'created'));
});

test('R32: Codex용 링크가 대소문자만 다른 경로를 가리켜도 Claude Code용을 보존한다', (t) => {
  const target = tmpDir(t, 'target');
  const claude = path.join(target, SKILL_DEST);
  fs.mkdirSync(claude, { recursive: true });
  if (!fs.existsSync(path.join(target, '.CLAUDE/skills/ai-sdlc'))) {
    t.skip('이 파일 시스템은 경로의 대소문자를 구분한다');
    return;
  }
  const source = blockedSource(t);
  const codex = path.join(target, CODEX_SKILL_DEST);
  fs.mkdirSync(path.dirname(codex), { recursive: true });
  fs.symlinkSync('../../.CLAUDE/skills/ai-sdlc', codex);

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(hashes(claude), hashes(source));
  assert.deepEqual(results.filter((r) => r.path.startsWith(CODEX_SKILL_DEST)), [
    { path: `${CODEX_SKILL_DEST}/`, status: 'skipped', note: 'Claude Code용과 같은 폴더' },
  ]);
});

test('R1: 표시가 없는 원본이면 Codex용 .agents/skills에도 같은 파일을 만든다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(hashes(path.join(target, CODEX_SKILL_DEST)), hashes(source));
  assert.deepEqual(results.slice(2, 4), [
    { path: `${CODEX_SKILL_DEST}/SKILL.md`, status: 'created' },
    { path: `${CODEX_SKILL_DEST}/templates.md`, status: 'created' },
  ]);
});

test('R4: 대상에서 고친 Codex용 스킬 파일도 원본 내용으로 돌아온다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  init({ targetDir: target, skillSourceDir: source });
  fs.writeFileSync(path.join(target, CODEX_SKILL_DEST, 'SKILL.md'), 'local edit\n');

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(hashes(path.join(target, CODEX_SKILL_DEST)), hashes(source));
  assert.deepEqual(results.slice(0, 4).map((r) => r.status), ['unchanged', 'unchanged', 'updated', 'unchanged']);
});

test('R12: 이 저장소의 Codex용 ai-sdlc는 원본에서 Claude Code 블록을 뺀 것과 같다', () => {
  const codex = path.join(repoRoot, CODEX_SKILL_DEST);
  const files = Object.keys(hashes(realSkillDir)).sort();
  assert.deepEqual(Object.keys(hashes(codex)).sort(), files);
  for (const file of files) {
    const expected = stripClaudeBlocks(file, fs.readFileSync(path.join(realSkillDir, file)));
    assert.deepEqual(fs.readFileSync(path.join(codex, file)), expected, file);
  }
});

test('R1: 실제 저장소의 스킬 폴더를 원본으로 써도 같다', (t) => {
  const target = tmpDir(t, 'target');

  init({ targetDir: target, skillSourceDir: realSkillDir });

  const copied = hashes(path.join(target, SKILL_DEST));
  assert.deepEqual(copied, hashes(realSkillDir));
  assert.deepEqual(Object.keys(copied).sort(), ['SKILL.md', 'templates.md']);
  assert.deepEqual(hashes(path.join(target, CODEX_SKILL_DEST)), hashes(path.join(repoRoot, CODEX_SKILL_DEST)));
});

test('R4: 대상에서 고친 스킬 파일은 원본 내용으로 돌아온다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  init({ targetDir: target, skillSourceDir: source });
  fs.writeFileSync(path.join(target, SKILL_DEST, 'SKILL.md'), 'local edit\n');

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(hashes(path.join(target, SKILL_DEST)), hashes(source));
  assert.deepEqual(skillResults(results), [
    { path: `${SKILL_DEST}/SKILL.md`, status: 'updated' },
    { path: `${SKILL_DEST}/templates.md`, status: 'unchanged' },
  ]);
});

test('R6: 원본을 고치면 다음 실행에 반영된다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  init({ targetDir: target, skillSourceDir: source });
  fs.writeFileSync(path.join(source, 'SKILL.md'), '# skill v2\n');

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.equal(fs.readFileSync(path.join(target, SKILL_DEST, 'SKILL.md'), 'utf8'), '# skill v2\n');
  assert.equal(skillResults(results)[0].status, 'updated');
});

test('원본에 없는 파일과 다른 스킬 폴더는 건드리지 않는다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  fs.mkdirSync(path.join(target, SKILL_DEST), { recursive: true });
  fs.mkdirSync(path.join(target, '.claude/skills/other'), { recursive: true });
  fs.writeFileSync(path.join(target, SKILL_DEST, 'my-notes.md'), 'mine\n');
  fs.writeFileSync(path.join(target, '.claude/skills/other/SKILL.md'), 'other\n');

  init({ targetDir: target, skillSourceDir: source });

  assert.equal(fs.readFileSync(path.join(target, SKILL_DEST, 'my-notes.md'), 'utf8'), 'mine\n');
  assert.equal(fs.readFileSync(path.join(target, '.claude/skills/other/SKILL.md'), 'utf8'), 'other\n');
});

test('R8: 원본과 대상이 같은 폴더면 unchanged이고 내용이 그대로다', (t) => {
  const target = tmpDir(t, 'target');
  const source = path.join(target, SKILL_DEST);
  fs.mkdirSync(source, { recursive: true });
  fs.writeFileSync(path.join(source, 'SKILL.md'), '# skill v1\n');
  fs.writeFileSync(path.join(source, 'templates.md'), fs.readFileSync(path.join(realSkillDir, 'templates.md')));
  const before = hashes(source);

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(hashes(source), before);
  assert.deepEqual(skillResults(results).map((r) => r.status), ['unchanged', 'unchanged']);
});

test('R27: orchestration 원본을 Claude Code용 폴더에만, ai-sdlc 다음에 만든다', (t) => {
  const source = fakeSource(t);
  const orchestration = fakeOrchestration(t);
  fs.writeFileSync(path.join(orchestration, '.DS_Store'), 'finder\n');
  const target = tmpDir(t, 'target');

  const results = init({ targetDir: target, skillSourceDir: source, orchestrationSourceDir: orchestration });

  assert.deepEqual(hashes(path.join(target, ORCHESTRATION_DEST)), hashes(orchestration));
  assert.equal(fs.existsSync(path.join(target, ORCHESTRATION_DEST, '.DS_Store')), false);
  assert.equal(fs.existsSync(path.join(target, '.agents/skills/orchestration')), false);
  assert.deepEqual(results.slice(3, 6), [
    { path: `${CODEX_SKILL_DEST}/templates.md`, status: 'created' },
    { path: `${ORCHESTRATION_DEST}/SKILL.md`, status: 'created' },
    { path: 'docs/STATUS.md', status: 'created' },
  ]);
});

test('R27: 실제 저장소의 orchestration 폴더를 원본으로 써도 같다', (t) => {
  const target = tmpDir(t, 'target');

  init({ targetDir: target, skillSourceDir: realSkillDir, orchestrationSourceDir: realOrchestrationDir });

  const copied = hashes(path.join(target, ORCHESTRATION_DEST));
  assert.deepEqual(copied, hashes(realOrchestrationDir));
  assert.deepEqual(Object.keys(copied), ['SKILL.md']);
});

test('R27, R31: 대상에서 고친 orchestration 파일도 표식이 남아 있으면 원본 내용으로 돌아온다', (t) => {
  const source = fakeSource(t);
  const orchestration = fakeOrchestration(t);
  const target = tmpDir(t, 'target');
  init({ targetDir: target, skillSourceDir: source, orchestrationSourceDir: orchestration });
  fs.writeFileSync(path.join(target, ORCHESTRATION_DEST, 'SKILL.md'), `${FAKE_ORCHESTRATION}local edit\n`);

  const results = init({ targetDir: target, skillSourceDir: source, orchestrationSourceDir: orchestration });

  assert.deepEqual(hashes(path.join(target, ORCHESTRATION_DEST)), hashes(orchestration));
  assert.deepEqual(results[4], { path: `${ORCHESTRATION_DEST}/SKILL.md`, status: 'updated' });
});

test('R27, R8: orchestration 원본과 대상이 같은 폴더면 unchanged이고 내용이 그대로다', (t) => {
  const target = tmpDir(t, 'target');
  const orchestration = path.join(target, ORCHESTRATION_DEST);
  fs.mkdirSync(orchestration, { recursive: true });
  fs.writeFileSync(path.join(orchestration, 'SKILL.md'), FAKE_ORCHESTRATION);
  const before = hashes(orchestration);

  const results = init({ targetDir: target, skillSourceDir: fakeSource(t), orchestrationSourceDir: orchestration });

  assert.deepEqual(hashes(orchestration), before);
  assert.deepEqual(results[4], { path: `${ORCHESTRATION_DEST}/SKILL.md`, status: 'unchanged' });
});

const NOT_OURS = { path: `${ORCHESTRATION_DEST}/`, status: 'skipped', note: 'harness가 설치한 스킬이 아님' };

function snapshot(file: string): unknown {
  const stat = fs.lstatSync(file);
  if (stat.isSymbolicLink()) return { link: fs.readlinkSync(file) };
  if (stat.isFile()) return { file: fs.readFileSync(file, 'utf8') };
  return { dir: hashes(file), entries: fs.readdirSync(file).sort() };
}

const NOT_OURS_CASES: [string, (dest: string, outside: string) => void][] = [
  ['SKILL.md에 표식이 없다', (dest) => {
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'SKILL.md'), '---\nname: orchestration\n---\n# my own skill\n');
  }],
  ['표식이 frontmatter 밖에만 있다', (dest) => {
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'SKILL.md'), '---\nname: orchestration\n---\ninstalled-by: harness\n');
  }],
  ['frontmatter가 닫히지 않았다', (dest) => {
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'SKILL.md'), '---\nmetadata:\n  installed-by: harness\n');
  }],
  ['SKILL.md 없이 다른 파일만 있다', (dest) => {
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'notes.md'), 'mine\n');
  }],
  ['빈 폴더다', (dest) => {
    fs.mkdirSync(dest, { recursive: true });
  }],
  ['폴더가 아니라 파일이다', (dest) => {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, 'not a folder\n');
  }],
  ['SKILL.md가 심볼릭 링크다', (dest) => {
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'real.md'), FAKE_ORCHESTRATION);
    fs.symlinkSync('real.md', path.join(dest, 'SKILL.md'));
  }],
  ['대상 폴더 밖을 가리키는 심볼릭 링크다', (dest, outside) => {
    fs.writeFileSync(path.join(outside, 'SKILL.md'), FAKE_ORCHESTRATION);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.symlinkSync(outside, dest);
  }],
];

for (const [name, arrange] of NOT_OURS_CASES) {
  test(`R31: 대상의 orchestration이 harness가 설치한 것이 아니면(${name}) 건드리지 않고 나머지를 만든다`, (t) => {
    const target = tmpDir(t, 'target');
    const outside = tmpDir(t, 'outside');
    const dest = path.join(target, ORCHESTRATION_DEST);
    arrange(dest, outside);
    const before = { dest: snapshot(dest), outside: hashes(outside) };

    const results = init({ targetDir: target, skillSourceDir: fakeSource(t), orchestrationSourceDir: fakeOrchestration(t) });

    assert.deepEqual({ dest: snapshot(dest), outside: hashes(outside) }, before);
    assert.deepEqual(results[4], NOT_OURS);
    assert.equal(results.filter((r) => r.path.startsWith(ORCHESTRATION_DEST)).length, 1);
    assert.equal(fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8'), AGENTS_MD);
  });
}

test('R7, R31: orchestration의 SKILL.md가 하드 링크면 표식을 읽지 않고 폴더의 갱신도 건너뛴다', (t) => {
  const target = tmpDir(t, 'target');
  const outside = path.join(tmpDir(t, 'outside'), 'SKILL.md');
  const dest = path.join(target, ORCHESTRATION_DEST);
  const orchestration = fakeOrchestration(t);
  fs.writeFileSync(path.join(orchestration, 'extra.md'), '새 파일\n');
  fs.writeFileSync(outside, FAKE_ORCHESTRATION);
  fs.mkdirSync(dest, { recursive: true });
  fs.linkSync(outside, path.join(dest, 'SKILL.md'));

  const results = init({ targetDir: target, skillSourceDir: fakeSource(t), orchestrationSourceDir: orchestration });

  assert.deepEqual(results.filter((r) => r.path.startsWith(ORCHESTRATION_DEST)), [
    { path: `${ORCHESTRATION_DEST}/SKILL.md`, status: 'skipped', note: '하드 링크' },
  ]);
  assert.deepEqual(fs.readdirSync(dest), ['SKILL.md']);
  assert.ok(results.some((r) => r.path === 'AGENTS.md' && r.status === 'created'));
});

test('R31: 표식은 CRLF 줄바꿈이나 파일 끝에서 닫히는 frontmatter에서도 찾는다', (t) => {
  for (const content of [
    '---\r\nname: orchestration\r\nmetadata:\r\n  installed-by: harness\r\n---\r\n# mine\r\n',
    '---\nmetadata:\n  installed-by: harness\n---',
  ]) {
    const target = tmpDir(t, 'target');
    const orchestration = fakeOrchestration(t);
    fs.mkdirSync(path.join(target, ORCHESTRATION_DEST), { recursive: true });
    fs.writeFileSync(path.join(target, ORCHESTRATION_DEST, 'SKILL.md'), content);

    const results = init({ targetDir: target, skillSourceDir: fakeSource(t), orchestrationSourceDir: orchestration });

    assert.deepEqual(results[4], { path: `${ORCHESTRATION_DEST}/SKILL.md`, status: 'updated' }, content);
    assert.deepEqual(hashes(path.join(target, ORCHESTRATION_DEST)), hashes(orchestration));
  }
});

test('R31: 표식 검사는 frontmatter 안의 줄만 본다', () => {
  assert.equal(hasHarnessMark(Buffer.from(FAKE_ORCHESTRATION)), true);
  assert.equal(hasHarnessMark(Buffer.from('# no frontmatter\ninstalled-by: harness\n')), false);
  assert.equal(hasHarnessMark(Buffer.from('---\ninstalled-by: harnesses\n---\n')), false);
});

test('orchestration 원본을 주지 않으면 orchestration 폴더를 만들지 않는다', (t) => {
  const target = tmpDir(t, 'target');

  const results = init({ targetDir: target, skillSourceDir: fakeSource(t) });

  assert.equal(fs.existsSync(path.join(target, ORCHESTRATION_DEST)), false);
  assert.equal(results.some((r) => r.path.startsWith(ORCHESTRATION_DEST)), false);
});

const realStatusTemplate = () =>
  extractStatusTemplate(fs.readFileSync(path.join(realSkillDir, 'templates.md'), 'utf8'));

test('R2, R3: 빈 대상에 docs 뼈대와 AGENTS.md를 만든다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.equal(fs.readFileSync(path.join(target, 'docs/STATUS.md'), 'utf8'), realStatusTemplate());
  assert.equal(fs.readFileSync(path.join(target, 'docs/specs/.gitkeep'), 'utf8'), '');
  assert.equal(fs.readFileSync(path.join(target, 'docs/archive/.gitkeep'), 'utf8'), '');
  assert.equal(fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8'), AGENTS_MD);
  assert.deepEqual(results.slice(4), [
    { path: 'docs/STATUS.md', status: 'created' },
    { path: 'docs/specs/.gitkeep', status: 'created' },
    { path: 'docs/archive/.gitkeep', status: 'created' },
    { path: 'AGENTS.md', status: 'created' },
    { path: '.claude/settings.json', status: 'created' },
  ]);
});

test('R3: AGENTS.md의 내용은 spec에 적힌 그대로다', () => {
  const spec = fs.readFileSync(path.join(realSkillDir, '../../../docs/specs/cli.md'), 'utf8');
  const section = spec.slice(spec.indexOf('### 생성되는 `AGENTS.md`'));
  const block = section.split('```')[1].replace(/^\n/, '');
  assert.equal(AGENTS_MD, block);
});

test('STATUS 양식은 templates.md의 코드 블록 그대로다', () => {
  const status = realStatusTemplate();
  assert.ok(status.startsWith('# Status\n'));
  assert.ok(status.includes('## 알려진 문제\n'));
  assert.ok(status.endsWith('테스트가 처음에 통과했는지.\n'));
  assert.ok(!status.includes('```'));
});

test('extractStatusTemplate: 제목이나 코드 블록이 없으면 오류', () => {
  assert.throws(() => extractStatusTemplate('# 양식\n'), /절을 찾지 못했습니다/);
  assert.throws(() => extractStatusTemplate('## docs/STATUS.md\n\n글만 있음\n'), /코드 블록을 찾지 못했습니다/);
  assert.throws(
    () => extractStatusTemplate('## docs/STATUS.md\n\n## 다음 절\n```\nx\n```\n'),
    /코드 블록을 찾지 못했습니다/,
  );
});

test('R2: docs/specs가 이미 있으면 그 안에 아무것도 만들지 않는다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  fs.mkdirSync(path.join(target, 'docs/specs'), { recursive: true });
  fs.writeFileSync(path.join(target, 'docs/specs/a.md'), 'a\n');

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(fs.readdirSync(path.join(target, 'docs/specs')), ['a.md']);
  assert.ok(fs.existsSync(path.join(target, 'docs/archive/.gitkeep')));
  assert.deepEqual(results.find((r) => r.path === 'docs/specs/'), {
    path: 'docs/specs/',
    status: 'skipped',
    note: '이미 있음',
  });
});

test('R4: 다시 실행해도 docs와 AGENTS.md는 내용과 수정 시각이 그대로다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  init({ targetDir: target, skillSourceDir: source });
  const kept = ['docs/STATUS.md', 'AGENTS.md', 'docs/specs/.gitkeep', 'docs/archive/.gitkeep'];
  fs.writeFileSync(path.join(target, 'docs/STATUS.md'), 'my status\n');
  fs.writeFileSync(path.join(target, 'AGENTS.md'), 'my agents\n');
  const snapshot = () =>
    kept.map((rel) => {
      const file = path.join(target, rel);
      return [rel, fs.readFileSync(file, 'utf8'), fs.statSync(file).mtimeMs];
    });
  const before = snapshot();

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(snapshot(), before);
  assert.deepEqual(
    results.slice(4).map((r) => r.status),
    ['skipped', 'skipped', 'skipped', 'skipped', 'unchanged'],
  );
});

test('R7: 결과의 모든 경로가 대상 폴더 아래다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');

  const results = init({ targetDir: target, skillSourceDir: source });

  for (const { path: rel } of results) {
    assert.ok(!path.relative(target, path.resolve(target, rel)).startsWith('..'), rel);
  }
});

test('R7: 하드 링크된 스킬 파일의 갱신을 건너뛰고 두 경로를 보존한다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  const outside = path.join(tmpDir(t, 'outside'), 'SKILL.md');
  const file = path.join(target, SKILL_DEST, 'SKILL.md');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(outside, '이전 스킬\n');
  fs.chmodSync(outside, 0o751);
  fs.linkSync(outside, file);

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(skillResults(results)[0], { path: `${SKILL_DEST}/SKILL.md`, status: 'skipped', note: '하드 링크' });
  assert.equal(fs.readFileSync(file, 'utf8'), '이전 스킬\n');
  const stat = fs.statSync(file, { bigint: true });
  assert.equal(stat.mode & 0o777n, 0o751n);
  assert.equal(stat.ino, fs.statSync(outside, { bigint: true }).ino);
  assert.equal(stat.nlink, 2n);
  assert.equal(fs.readFileSync(outside, 'utf8'), '이전 스킬\n');
  assert.deepEqual(fs.readdirSync(path.dirname(file)).sort(), ['SKILL.md', 'templates.md']);
});

test('R7: 하드 링크가 없는 스킬 파일은 갱신한 뒤에도 아이노드가 같다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  const file = path.join(target, SKILL_DEST, 'SKILL.md');
  const content = read(source, 'SKILL.md');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${content}\n대상에 더한 내용\n`);
  const before = fs.statSync(file, { bigint: true });

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(skillResults(results)[0], { path: `${SKILL_DEST}/SKILL.md`, status: 'updated' });
  assert.equal(fs.readFileSync(file, 'utf8'), content);
  assert.equal(fs.statSync(file, { bigint: true }).ino, before.ino);
});

test('R7: 대상 안의 심볼릭 링크가 밖을 가리키면 쓰지 않는다', (t) => {
  const source = fakeSource(t);
  const outside = tmpDir(t, 'outside');
  const target = tmpDir(t, 'target');
  fs.symlinkSync(outside, path.join(target, '.claude'));

  assert.throws(() => init({ targetDir: target, skillSourceDir: source }), WriteError);
  assert.deepEqual(fs.readdirSync(outside), []);
});

test('R7: 끊어진 심볼릭 링크를 타고 밖에 파일을 만들지 않는다', (t) => {
  const source = fakeSource(t);
  const outside = tmpDir(t, 'outside');
  const target = tmpDir(t, 'target');
  fs.mkdirSync(path.join(target, SKILL_DEST), { recursive: true });
  fs.symlinkSync(path.join(outside, 'planted.md'), path.join(target, SKILL_DEST, 'SKILL.md'));

  assert.throws(() => init({ targetDir: target, skillSourceDir: source }), WriteError);
  assert.deepEqual(fs.readdirSync(outside), []);
});

test('대상의 스킬 파일이 다른 스킬을 가리키는 심볼릭 링크면 그 파일을 덮어쓰지 않는다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  fs.mkdirSync(path.join(target, SKILL_DEST), { recursive: true });
  fs.mkdirSync(path.join(target, '.claude/skills/other'));
  fs.writeFileSync(path.join(target, '.claude/skills/other/SKILL.md'), 'other\n');
  fs.symlinkSync('../other/SKILL.md', path.join(target, SKILL_DEST, 'SKILL.md'));

  assert.throws(() => init({ targetDir: target, skillSourceDir: source }), WriteError);
  assert.equal(fs.readFileSync(path.join(target, '.claude/skills/other/SKILL.md'), 'utf8'), 'other\n');
});

test('extractStatusTemplate: 줄 끝이 CRLF여도 같은 양식을 돌려준다', () => {
  const lf = fs.readFileSync(path.join(realSkillDir, 'templates.md'), 'utf8');
  assert.equal(extractStatusTemplate(lf.replaceAll('\n', '\r\n')), extractStatusTemplate(lf));
});

test('R7: 이름이 점 두 개로 시작하는 대상 안의 폴더는 밖으로 보지 않는다', (t) => {
  const source = fakeSource(t);
  const target = tmpDir(t, 'target');
  fs.mkdirSync(path.join(target, '..data'));
  fs.symlinkSync('..data', path.join(target, 'docs'));

  init({ targetDir: target, skillSourceDir: source });

  assert.ok(fs.existsSync(path.join(target, '..data/STATUS.md')));
});

test('원본을 읽지 못하면 대상에 아무것도 쓰지 않는다', (t) => {
  if (process.getuid?.() === 0) return t.skip('root는 권한 없는 파일도 읽을 수 있다');
  const source = fakeSource(t);
  fs.writeFileSync(path.join(source, 'z.md'), 'z\n');
  fs.chmodSync(path.join(source, 'z.md'), 0o000);
  const target = tmpDir(t, 'target');

  assert.throws(() => init({ targetDir: target, skillSourceDir: source }), /EACCES/);
  assert.deepEqual(fs.readdirSync(target), []);
});

test('원본 폴더의 심볼릭 링크는 따라가지 않고 건너뛴다', (t) => {
  const source = fakeSource(t);
  fs.symlinkSync('.', path.join(source, 'latest'));
  fs.symlinkSync('missing.md', path.join(source, 'dangling.md'));
  const target = tmpDir(t, 'target');

  const results = init({ targetDir: target, skillSourceDir: source });

  assert.deepEqual(skillResults(results).map((r) => r.path), [
    `${SKILL_DEST}/SKILL.md`,
    `${SKILL_DEST}/templates.md`,
  ]);
});
