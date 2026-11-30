import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { CLAUDE_OPEN, hasHarnessMark, stripClaudeBlocks } from '../src/init.ts';
import { HINT_LINE } from '../src/lint.ts';
import { hashes, realOrchestrationDir, realSkillDir, repoRoot } from './helpers.ts';

const ORCHESTRATION = realOrchestrationDir;
const CODEX_ORCHESTRATION = path.join(repoRoot, '.agents/skills/orchestration');
const AI_SDLC = path.join(realSkillDir, 'SKILL.md');
const aiSdlc = () => fs.readFileSync(AI_SDLC);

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

function templateBlock(section: string, title: string, language = ''): string {
  const titleLine = `\n${title}\n`;
  const start = section.indexOf(titleLine);
  assert.notEqual(start, -1, `${title} 양식 제목이 없습니다`);
  const nextTitle = /^(?:#{1,6} |(?:\*\*[^*\n]+\*\* \([^)\n]+\)|[^\n]+\(R[^)\n]+\)):$)/m;
  const [body] = section.slice(start + titleLine.length).split(nextTitle, 1);
  const blocks = body.matchAll(/^```([^\n]*)\n([\s\S]*?)^```$/gm);
  const template = Array.from(blocks).find((block) => block[1] === language);
  assert.ok(template, `${title}에 ${language ? `${language} ` : ''}코드 블록이 없습니다`);
  return template[2];
}

test('skills R1: orchestration 스킬의 frontmatter에 폴더와 같은 이름과 한국어 설명이 있다', () => {
  const fields = frontmatter(path.join(ORCHESTRATION, 'SKILL.md'));
  assert.equal(fields.name, path.basename(ORCHESTRATION));
  assert.match(fields.description ?? '', /[가-힣]/);
  assert.match(fields.description ?? '', /hc/);
  assert.match(fields.description ?? '', /시작하기 전에 먼저 읽으시오/);
  assert.match(fields.description ?? '', /작은 일/);
});

test('cli R36: orchestration hook 줄의 작은 일 기준은 orchestration의 description과 같은 글자다', () => {
  const criterion = '질문에 답하기, 파일 몇 개 읽기, 한 파일에서 20줄 이하를 고치는 작은 일이 아니면';
  assert.ok(HINT_LINE.startsWith(criterion), HINT_LINE);
  assert.ok(frontmatter(path.join(ORCHESTRATION, 'SKILL.md')).description?.includes(criterion));
});

test('skills R1, cli R31: orchestration 원본의 frontmatter에 harness 표식이 있다', () => {
  assert.equal(hasHarnessMark(fs.readFileSync(path.join(ORCHESTRATION, 'SKILL.md'))), true);
});

test('R29: 이 저장소의 Claude용 orchestration 스킬과 Codex용 사본은 내용이 같다', () => {
  assert.deepEqual(hashes(CODEX_ORCHESTRATION), hashes(ORCHESTRATION));
});

test('skills R15: 검증자 양식과 범위 diff 함수는 명세와 같은 글자다', () => {
  const skill = fs.readFileSync(path.join(ORCHESTRATION, 'SKILL.md'), 'utf8');
  const spec = fs.readFileSync(path.join(repoRoot, 'docs/specs/skills.md'), 'utf8');
  const skillTemplates = skill.split('\n## 9. 작업 글 양식\n')[1]?.split('\n## ')[0] ?? '';
  const specTemplates = spec.split('\n### 작업 글 양식\n')[1]?.split('\n### ')[0] ?? '';
  const titles = [
    ['**검증자** (8.1, 8.2, 8.3):', '검증자(R12~R15):'],
    ['**다시 검증하는 검증자** (8.1, 8.3):', '다시 검증하는 검증자(R12, R14, R15):'],
  ] as const;
  for (const [skillTitle, specTitle] of titles) {
    assert.equal(templateBlock(skillTemplates, skillTitle), templateBlock(specTemplates, specTitle));
  }
  const [skillTitle, specTitle] = titles[1];
  assert.equal(templateBlock(skillTemplates, skillTitle, 'bash'), templateBlock(specTemplates, specTitle, 'bash'));
});

test('skills R18: ai-sdlc 원본에 짝이 맞는 Claude Code 블록이 셋 있고, 뺀 내용에는 orchestration이 없다', () => {
  const lines = aiSdlc().toString('utf8').split('\n');
  assert.equal(lines.filter((line) => line === CLAUDE_OPEN).length, 3);
  const stripped = stripClaudeBlocks('SKILL.md', aiSdlc()).toString('utf8');
  assert.doesNotMatch(stripped, /orchestration/);
  assert.doesNotMatch(stripped, /claude-code/);
});

test('skills R19: Claude Code용과 Codex용 ai-sdlc 모두에 작은 일 절이 있고 description이 그 절을 가리킨다', () => {
  assert.match(aiSdlc().toString('utf8'), /\n## 작은 일\n/);
  assert.match(stripClaudeBlocks('SKILL.md', aiSdlc()).toString('utf8'), /\n## 작은 일\n/);
  assert.match(frontmatter(AI_SDLC).description ?? '', /작은 일/);
});

test('skills R3, R19: 작은 일의 기준 문구가 orchestration과 ai-sdlc에 같은 글자로 있다', () => {
  const criterion = '한 파일에서 20줄 이하를 고치고 확인 명령 하나로 결과를 확인할 수 있는 일';
  assert.ok(fs.readFileSync(path.join(ORCHESTRATION, 'SKILL.md'), 'utf8').includes(criterion));
  assert.ok(aiSdlc().toString('utf8').includes(criterion));
});
