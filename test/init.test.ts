import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import {
  CODEX_SKILL_DEST,
  hasHarnessMark,
  init,
  ORCHESTRATION_DEST,
  SKILL_DEST,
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

test('R1: Codex용 .agents/skills에도 같은 파일을 만든다', (t) => {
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

test('R12: 이 저장소의 Claude용 스킬과 Codex용 스킬은 내용이 같다', () => {
  assert.deepEqual(hashes(path.join(repoRoot, CODEX_SKILL_DEST)), hashes(realSkillDir));
});

test('R1: 실제 저장소의 스킬 폴더를 원본으로 써도 같다', (t) => {
  const target = tmpDir(t, 'target');

  init({ targetDir: target, skillSourceDir: realSkillDir });

  const copied = hashes(path.join(target, SKILL_DEST));
  assert.deepEqual(copied, hashes(realSkillDir));
  assert.deepEqual(Object.keys(copied).sort(), ['SKILL.md', 'templates.md']);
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
    ['skipped', 'skipped', 'skipped', 'skipped'],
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
