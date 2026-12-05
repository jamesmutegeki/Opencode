'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  installArtifacts,
  rewriteAgentModels,
} = require('./lib/external-agent-collections');

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opencode-external-collections-'));
  const configDir = path.join(root, 'config');
  const sourceDir = path.join(root, 'source');
  const karpathySkillDir = path.join(sourceDir, 'karpathy-skills', 'skills', 'karpathy-guidelines');
  const wshobsonDir = path.join(sourceDir, 'wshobson', '.opencode');

  fs.mkdirSync(path.join(configDir, 'agents'), { recursive: true });
  fs.mkdirSync(path.join(configDir, 'commands'), { recursive: true });
  fs.mkdirSync(path.join(configDir, 'skills'), { recursive: true });
  fs.mkdirSync(path.join(wshobsonDir, 'agents'), { recursive: true });
  fs.mkdirSync(path.join(wshobsonDir, 'commands'), { recursive: true });
  fs.mkdirSync(path.join(wshobsonDir, 'skills', 'example-skill'), { recursive: true });
  fs.mkdirSync(karpathySkillDir, { recursive: true });

  fs.writeFileSync(
    path.join(wshobsonDir, 'agents', 'example-agent.md'),
    '---\nname: example-agent\nmodel: anthropic/claude-sonnet-5\n---\n\nBody\n',
  );
  fs.writeFileSync(
    path.join(wshobsonDir, 'commands', 'example-command.md'),
    '---\ndescription: Example command\n---\n\nRun the example.\n',
  );
  fs.writeFileSync(
    path.join(wshobsonDir, 'skills', 'example-skill', 'SKILL.md'),
    '---\nname: example-skill\ndescription: Example skill\n---\n\nSkill body.\n',
  );
  fs.writeFileSync(
    path.join(karpathySkillDir, 'SKILL.md'),
    '---\nname: karpathy-guidelines\ndescription: Karpathy guidelines\n---\n\nGuideline body.\n',
  );

  return {
    root,
    configDir,
    sourceDir,
    karpathySkillDir,
    wshobsonDir,
    manifestPath: path.join(configDir, 'cache', 'external-agent-collections.json'),
  };
}

test('rewriteAgentModels maps generated Anthropic selectors to FCC selectors', () => {
  const source = [
    '---',
    'name: example-agent',
    'model: anthropic/claude-sonnet-5',
    '---',
    '',
    'The body mentions anthropic/claude-sonnet-5 but must not be rewritten.',
  ].join('\n');

  const result = rewriteAgentModels(source);

  assert.match(result, /^model: fcc\/sonnet-5$/m);
  assert.match(result, /body mentions anthropic\/claude-sonnet-5/);
  assert.doesNotMatch(result, /^model: anthropic\//m);
});

test('installArtifacts installs hard-linked files and junction-linked skill directories', () => {
  const fixture = makeFixture();

  const report = installArtifacts(fixture);

  const agentDestination = path.join(fixture.configDir, 'agents', 'example-agent.md');
  const commandDestination = path.join(fixture.configDir, 'commands', 'example-command.md');
  const skillDestination = path.join(fixture.configDir, 'skills', 'example-skill');
  const karpathyDestination = path.join(fixture.configDir, 'skills', 'karpathy-guidelines');

  assert.equal(report.installed, 4);
  assert.equal(fs.readFileSync(agentDestination, 'utf8'), fs.readFileSync(path.join(fixture.wshobsonDir, 'agents', 'example-agent.md'), 'utf8'));
  assert.equal(fs.readFileSync(commandDestination, 'utf8'), fs.readFileSync(path.join(fixture.wshobsonDir, 'commands', 'example-command.md'), 'utf8'));
  assert.equal(fs.statSync(agentDestination).ino, fs.statSync(path.join(fixture.wshobsonDir, 'agents', 'example-agent.md')).ino);
  assert.equal(fs.lstatSync(skillDestination).isSymbolicLink(), true);
  assert.equal(fs.lstatSync(karpathyDestination).isSymbolicLink(), true);
  assert.equal(fs.readFileSync(path.join(skillDestination, 'SKILL.md'), 'utf8'), '---');
  assert.equal(fs.existsSync(fixture.manifestPath), true);
});

test('installArtifacts refuses to overwrite an unmanaged destination', () => {
  const fixture = makeFixture();
  const agentDestination = path.join(fixture.configDir, 'agents', 'example-agent.md');
  fs.writeFileSync(agentDestination, 'local user agent\n');

  assert.throws(
    () => installArtifacts(fixture),
    /already exists and is not managed by this installer/,
  );
  assert.equal(fs.readFileSync(agentDestination, 'utf8'), 'local user agent\n');
});

test('installArtifacts removes stale managed artifacts and reinstalls current files', () => {
  const fixture = makeFixture();
  installArtifacts(fixture);

  const staleSkill = path.join(fixture.configDir, 'skills', 'example-skill');
  fs.rmSync(path.join(fixture.wshobsonDir, 'skills', 'example-skill'), { recursive: true, force: true });
  fs.writeFileSync(
    path.join(fixture.wshobsonDir, 'agents', 'example-agent.md'),
    '---\nname: example-agent\nmodel: fcc/sonnet-5\n---\n\nUpdated\n',
  );

  const report = installArtifacts(fixture);

  assert.equal(report.removed, 1);
  assert.equal(fs.existsSync(staleSkill), false);
  assert.match(fs.readFileSync(path.join(fixture.configDir, 'agents', 'example-agent.md'), 'utf8'), /Updated/);
});
