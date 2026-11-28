import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { hasHarnessMark } from '../src/init.ts';
import { hashes, realOrchestrationDir, repoRoot } from './helpers.ts';

const ORCHESTRATION = realOrchestrationDir;
const CODEX_ORCHESTRATION = path.join(repoRoot, '.agents/skills/orchestration');

function frontmatter(file: string): Record<string, string> {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(fs.readFileSync(file, 'utf8'));
  assert.ok(match, `${file}에 frontmatter가 없습니다`);
  const fields: Record<string, string> = {};
  for (const line of match[1].split('\n')) {
    const at = line.indexOf(':');
    if (at === -1) continue;
    fields[line.slice(0, at).trim()] = line
      .slice(at + 1)
      .trim()
      .replace(/^"(.*)"$/, '$1');
  }
  return fields;
}

test('skills R1: orchestration 스킬의 frontmatter에 폴더와 같은 이름과 한국어 설명이 있다', () => {
  const fields = frontmatter(path.join(ORCHESTRATION, 'SKILL.md'));
  assert.equal(fields.name, path.basename(ORCHESTRATION));
  assert.match(fields.description ?? '', /[가-힣]/);
  assert.match(fields.description ?? '', /hc/);
});

test('skills R1, cli R31: orchestration 원본의 frontmatter에 harness 표식이 있다', () => {
  assert.equal(hasHarnessMark(fs.readFileSync(path.join(ORCHESTRATION, 'SKILL.md'))), true);
});

test('R29: 이 저장소의 Claude용 orchestration 스킬과 Codex용 사본은 내용이 같다', () => {
  assert.deepEqual(hashes(CODEX_ORCHESTRATION), hashes(ORCHESTRATION));
});
