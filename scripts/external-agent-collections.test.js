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
const installer = require('./install-external-agent-collections');

function makeFixture(t, prefix = 'opencode-external-collections-') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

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

function makeVersion1MigrationFixture(t) {
  const fixture = makeFixture(t);
  const legacyWshobsonDir = path.join(fixture.sourceDir, 'legacy-wshobson', '.opencode');
  fs.mkdirSync(path.join(legacyWshobsonDir, 'agents'), { recursive: true });
  fs.mkdirSync(path.join(legacyWshobsonDir, 'commands'), { recursive: true });
  fs.mkdirSync(path.join(legacyWshobsonDir, 'skills', 'example-skill'), { recursive: true });
  fs.copyFileSync(
    path.join(fixture.wshobsonDir, 'agents', 'example-agent.md'),
    path.join(legacyWshobsonDir, 'agents', 'example-agent.md'),
  );
  fs.copyFileSync(
    path.join(fixture.wshobsonDir, 'commands', 'example-command.md'),
    path.join(legacyWshobsonDir, 'commands', 'example-command.md'),
  );
  fs.copyFileSync(
    path.join(fixture.wshobsonDir, 'skills', 'example-skill', 'SKILL.md'),
    path.join(legacyWshobsonDir, 'skills', 'example-skill', 'SKILL.md'),
  );

  const legacyArtifacts = [
    {
      kind: 'file',
      category: 'agent',
      source: path.join(legacyWshobsonDir, 'agents', 'example-agent.md'),
      destination: path.join(fixture.configDir, 'agents', 'example-agent.md'),
    },
    {
      kind: 'file',
      category: 'command',
      source: path.join(legacyWshobsonDir, 'commands', 'example-command.md'),
      destination: path.join(fixture.configDir, 'commands', 'example-command.md'),
    },
    {
      kind: 'junction',
      category: 'skill',
      source: path.join(legacyWshobsonDir, 'skills', 'example-skill'),
      destination: path.join(fixture.configDir, 'skills', 'example-skill'),
    },
    {
      kind: 'junction',
      category: 'skill',
      source: fixture.karpathySkillDir,
      destination: path.join(fixture.configDir, 'skills', 'karpathy-guidelines'),
    },
  ];
  fs.mkdirSync(path.dirname(fixture.manifestPath), { recursive: true });
  fs.writeFileSync(
    fixture.manifestPath,
    `${JSON.stringify({ version: 1, updatedAt: null, artifacts: legacyArtifacts }, null, 2)}\n`,
  );
  for (const artifact of legacyArtifacts) {
    if (artifact.kind === 'file') {
      fs.linkSync(artifact.source, artifact.destination);
    } else {
      fs.symlinkSync(artifact.source, artifact.destination, 'junction');
    }
  }

  return { ...fixture, legacyWshobsonDir, legacyArtifacts };
}

test('rewriteAgentModels maps only YAML frontmatter model values', () => {
  const source = [
    '---',
    'name: example-agent',
    'model: anthropic/claude-sonnet-5',
    '---',
    '',
    'The body mentions anthropic/claude-sonnet-5 but must not be rewritten.',
    '',
    '```yaml',
    'model: anthropic/claude-sonnet-5',
    '```',
  ].join('\n');

  const result = rewriteAgentModels(source);

  assert.match(result, /^model: fcc\/sonnet-5$/m);
  assert.match(result, /body mentions anthropic\/claude-sonnet-5/);
  assert.match(result, /```yaml\nmodel: anthropic\/claude-sonnet-5/);
});

test('rewriteAgentModels preserves quotes and trailing comments', () => {
  const quoted = rewriteAgentModels('---\nmodel: "anthropic/claude-opus-4-8" # keep\n---\n');
  const singleQuoted = rewriteAgentModels("---\nmodel: 'anthropic/claude-haiku-4-5'\n---\n");

  assert.match(quoted, /^model: "fcc\/opus-4" # keep$/m);
  assert.match(singleQuoted, /^model: 'fcc\/haiku-4-5'$/m);
});

test('installArtifacts installs hard-linked files and junction-linked skill directories', (t) => {
  const fixture = makeFixture(t);

  const report = installArtifacts(fixture);

  const agentDestination = path.join(fixture.configDir, 'agents', 'example-agent.md');
  const commandDestination = path.join(fixture.configDir, 'commands', 'example-command.md');
  const skillDestination = path.join(fixture.configDir, 'skills', 'example-skill');
  const karpathyDestination = path.join(fixture.configDir, 'skills', 'karpathy-guidelines');

  assert.equal(report.installed, 4);
  assert.equal(report.removed, 0);
  assert.equal(report.refreshed, 0);
  assert.equal(report.unchanged, 0);
  assert.match(fs.readFileSync(agentDestination, 'utf8'), /^model: fcc\/sonnet-5$/m);
  assert.match(fs.readFileSync(path.join(fixture.wshobsonDir, 'agents', 'example-agent.md'), 'utf8'), /^model: anthropic\/claude-sonnet-5$/m);
  assert.equal(fs.readFileSync(commandDestination, 'utf8'), fs.readFileSync(path.join(fixture.wshobsonDir, 'commands', 'example-command.md'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(fixture.manifestPath, 'utf8'));
  const managedAgent = manifest.artifacts.find((artifact) => artifact.category === 'agent');
  assert.notEqual(fs.statSync(agentDestination).ino, fs.statSync(path.join(fixture.wshobsonDir, 'agents', 'example-agent.md')).ino);
  assert.equal(fs.statSync(agentDestination).ino, fs.statSync(managedAgent.source).ino);
  assert.equal(fs.lstatSync(skillDestination).isSymbolicLink(), true);
  assert.equal(fs.lstatSync(karpathyDestination).isSymbolicLink(), true);
  assert.equal(
    fs.readFileSync(path.join(skillDestination, 'SKILL.md'), 'utf8'),
    fs.readFileSync(path.join(fixture.wshobsonDir, 'skills', 'example-skill', 'SKILL.md'), 'utf8'),
  );
  assert.equal(fs.existsSync(fixture.manifestPath), true);
});

test('installArtifacts rejects legacy skill sources in a version 3 manifest', (t) => {
  const fixture = makeFixture(t);
  const legacyWshobsonDir = path.join(fixture.sourceDir, 'legacy-wshobson', '.opencode');
  const legacySkillDir = path.join(legacyWshobsonDir, 'skills', 'example-skill');
  const destination = path.join(fixture.configDir, 'skills', 'example-skill');
  fs.mkdirSync(legacySkillDir, { recursive: true });
  fs.writeFileSync(
    path.join(legacySkillDir, 'SKILL.md'),
    '---\nname: example-skill\ndescription: Legacy skill\n---\n\nLegacy body.\n',
  );
  fs.symlinkSync(legacySkillDir, destination, 'junction');
  fs.mkdirSync(path.dirname(fixture.manifestPath), { recursive: true });
  fs.writeFileSync(
    fixture.manifestPath,
    `${JSON.stringify({
      version: 3,
      updatedAt: null,
      artifacts: [
        {
          kind: 'junction',
          category: 'skill',
          source: legacySkillDir,
          destination,
        },
      ],
    }, null, 2)}\n`,
  );

  assert.throws(
    () => installArtifacts({ ...fixture, legacyWshobsonDir }),
    /skill source is outside the approved collections/,
  );
  assert.equal(fs.lstatSync(destination).isSymbolicLink(), true);
  assert.equal(fs.readlinkSync(destination), legacySkillDir);
});

test('installArtifacts migrates a version 1 manifest from the legacy checkout', (t) => {
  const fixture = makeVersion1MigrationFixture(t);

  const report = installArtifacts(fixture);

  assert.equal(report.installed, 0);
  assert.equal(report.removed, 0);
  assert.equal(report.refreshed, 3);
  assert.equal(report.unchanged, 1);
  const manifest = JSON.parse(fs.readFileSync(fixture.manifestPath, 'utf8'));
  assert.equal(manifest.version, 3);
  assert.equal(manifest.artifacts.length, 4);

  const byDestination = new Map(
    manifest.artifacts.map((artifact) => [path.basename(artifact.destination), artifact]),
  );
  const agent = byDestination.get('example-agent.md');
  const command = byDestination.get('example-command.md');
  const skill = byDestination.get('example-skill');
  assert.equal(fs.statSync(agent.destination).ino, fs.statSync(agent.source).ino);
  assert.equal(fs.statSync(command.destination).ino, fs.statSync(command.source).ino);
  assert.equal(fs.readlinkSync(skill.destination), path.join(fixture.wshobsonDir, 'skills', 'example-skill'));
  assert.ok(agent.upstreamSource.startsWith(path.join(fixture.wshobsonDir, 'agents')));
  assert.ok(command.upstreamSource.startsWith(path.join(fixture.wshobsonDir, 'commands')));
  assert.equal(
    manifest.artifacts.some((artifact) => JSON.stringify(artifact).includes(fixture.legacyWshobsonDir)),
    false,
  );

  const secondReport = installArtifacts(fixture);
  assert.equal(secondReport.installed, 0);
  assert.equal(secondReport.refreshed, 0);
  assert.equal(secondReport.removed, 0);
  assert.equal(secondReport.unchanged, 4);
});

test('installArtifacts restores a version 1 manifest when migration publishing fails', (t) => {
  const fixture = makeVersion1MigrationFixture(t);
  const originalManifest = fs.readFileSync(fixture.manifestPath);
  const fileSystem = {
    ...fs,
    renameSync(source, destination) {
      if (
        String(source).includes(path.join('new', '0001-example-command.md')) &&
        String(destination).endsWith('example-command.md')
      ) {
        const error = new Error('injected migration publish failure');
        error.code = 'EIO';
        throw error;
      }
      return fs.renameSync(source, destination);
    },
  };

  assert.throws(
    () => installArtifacts(fixture, { fileSystem }),
    /injected migration publish failure/,
  );

  assert.deepEqual(fs.readFileSync(fixture.manifestPath), originalManifest);
  assert.equal(
    fs.statSync(path.join(fixture.configDir, 'agents', 'example-agent.md')).ino,
    fs.statSync(path.join(fixture.legacyWshobsonDir, 'agents', 'example-agent.md')).ino,
  );
  assert.equal(
    fs.statSync(path.join(fixture.configDir, 'commands', 'example-command.md')).ino,
    fs.statSync(path.join(fixture.legacyWshobsonDir, 'commands', 'example-command.md')).ino,
  );
  assert.equal(
    fs.readlinkSync(path.join(fixture.configDir, 'skills', 'example-skill')),
    path.join(fixture.legacyWshobsonDir, 'skills', 'example-skill'),
  );
});

test('installArtifacts refuses to overwrite an unmanaged destination', (t) => {
  const fixture = makeFixture(t);
  const agentDestination = path.join(fixture.configDir, 'agents', 'example-agent.md');
  fs.writeFileSync(agentDestination, 'local user agent\n');

  assert.throws(
    () => installArtifacts(fixture),
    /already exists and is not managed by this installer/,
  );
  assert.equal(fs.readFileSync(agentDestination, 'utf8'), 'local user agent\n');
});

test('installArtifacts refuses to delete a managed destination replaced by a user file', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);

  const agentDestination = path.join(fixture.configDir, 'agents', 'example-agent.md');
  fs.unlinkSync(agentDestination);
  fs.writeFileSync(agentDestination, 'replacement user file\n');

  assert.throws(
    () => installArtifacts(fixture),
    /no longer matches the managed artifact/,
  );
  assert.equal(fs.readFileSync(agentDestination, 'utf8'), 'replacement user file\n');
});

test('installArtifacts removes stale managed artifacts and reinstalls current files', (t) => {
  const fixture = makeFixture(t);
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

test('installArtifacts is idempotent', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);

  const report = installArtifacts(fixture);

  assert.equal(report.installed, 0);
  assert.equal(report.removed, 0);
  assert.equal(report.refreshed, 0);
  assert.equal(report.unchanged, 4);
});

test('installArtifacts leaves an unchanged manifest byte-for-byte untouched', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);
  const fixedTime = new Date('2024-01-02T03:04:05.000Z');
  fs.utimesSync(fixture.manifestPath, fixedTime, fixedTime);
  const originalBytes = fs.readFileSync(fixture.manifestPath);
  const originalMtime = fs.statSync(fixture.manifestPath).mtimeMs;

  installArtifacts(fixture);

  assert.deepEqual(fs.readFileSync(fixture.manifestPath), originalBytes);
  assert.equal(fs.statSync(fixture.manifestPath).mtimeMs, originalMtime);
});

test('installArtifacts rejects a manifest destination outside managed namespaces', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);

  const manifest = JSON.parse(fs.readFileSync(fixture.manifestPath, 'utf8'));
  manifest.artifacts[0].destination = path.join(fixture.configDir, 'opencode.json');
  fs.writeFileSync(fixture.manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  assert.throws(
    () => installArtifacts(fixture),
    /Invalid external agent collection manifest/,
  );
  assert.equal(fs.existsSync(path.join(fixture.configDir, 'opencode.json')), false);
});

test('installArtifacts rejects a malformed manifest without changing artifacts', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);
  fs.writeFileSync(fixture.manifestPath, '{not-json');

  assert.throws(
    () => installArtifacts(fixture),
    /Invalid external agent collection manifest/,
  );
  assert.equal(fs.existsSync(path.join(fixture.configDir, 'agents', 'example-agent.md')), true);
});

test('installArtifacts rolls back published replacements when a publish step fails', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);
  const originalManifest = fs.readFileSync(fixture.manifestPath, 'utf8');

  const agentSource = path.join(fixture.wshobsonDir, 'agents', 'example-agent.md');
  const commandSource = path.join(fixture.wshobsonDir, 'commands', 'example-command.md');
  fs.unlinkSync(agentSource);
  fs.writeFileSync(agentSource, '---\nmodel: fcc/sonnet-5\n---\n\nNew agent\n');
  fs.unlinkSync(commandSource);
  fs.writeFileSync(commandSource, '---\ndescription: Example command\n---\n\nNew command\n');

  let failed = false;
  const fileSystem = {
    ...fs,
    renameSync(source, destination) {
      if (
        !failed &&
        String(source).includes('.external-agent-collections-staging') &&
        String(destination).endsWith('example-command.md')
      ) {
        failed = true;
        const error = new Error('injected publish failure');
        error.code = 'EIO';
        throw error;
      }
      return fs.renameSync(source, destination);
    },
  };

  assert.throws(
    () => installArtifacts(fixture, { fileSystem }),
    /injected publish failure/,
  );
  assert.match(fs.readFileSync(path.join(fixture.configDir, 'agents', 'example-agent.md'), 'utf8'), /Body/);
  assert.match(fs.readFileSync(path.join(fixture.configDir, 'commands', 'example-command.md'), 'utf8'), /Run the example/);
  assert.equal(fs.readFileSync(fixture.manifestPath, 'utf8'), originalManifest);
});

test('installArtifacts preflights cross-volume hard links before changing destinations', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);
  const originalManifest = fs.readFileSync(fixture.manifestPath, 'utf8');

  const agentSource = path.join(fixture.wshobsonDir, 'agents', 'example-agent.md');
  fs.unlinkSync(agentSource);
  fs.writeFileSync(agentSource, '---\nmodel: fcc/sonnet-5\n---\n\nNew agent\n');

  let links = 0;
  const fileSystem = {
    ...fs,
    linkSync(source, destination) {
      links += 1;
      if (links === 2) {
        const error = new Error('cross-device link not permitted');
        error.code = 'EXDEV';
        throw error;
      }
      return fs.linkSync(source, destination);
    },
  };

  assert.throws(
    () => installArtifacts(fixture, { fileSystem }),
    /cross-device link not permitted/,
  );
  assert.equal(links, 2);
  assert.match(fs.readFileSync(path.join(fixture.configDir, 'agents', 'example-agent.md'), 'utf8'), /Body/);
  assert.equal(fs.readFileSync(fixture.manifestPath, 'utf8'), originalManifest);
});

test('installArtifacts rejects a junction used as a destination parent', (t) => {
  const fixture = makeFixture(t);
  const outsideSkills = path.join(fixture.root, 'outside-skills');
  fs.mkdirSync(outsideSkills, { recursive: true });
  fs.rmSync(path.join(fixture.configDir, 'skills'), { recursive: true, force: true });
  fs.symlinkSync(outsideSkills, path.join(fixture.configDir, 'skills'), 'junction');

  assert.throws(
    () => installArtifacts(fixture),
    /reparse point|symbolic link/i,
  );
  assert.equal(fs.readdirSync(outsideSkills).length, 0);
});

test('installArtifacts supports config and source paths containing spaces', (t) => {
  const fixture = makeFixture(t, 'opencode external collections-');
  const report = installArtifacts(fixture);

  assert.equal(report.installed, 4);
  assert.equal(fs.existsSync(path.join(fixture.configDir, 'agents', 'example-agent.md')), true);
  assert.equal(fs.existsSync(path.join(fixture.configDir, 'skills', 'karpathy-guidelines')), true);
});

test('installArtifacts writes a version 3 manifest', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);

  const manifest = JSON.parse(fs.readFileSync(fixture.manifestPath, 'utf8'));
  assert.equal(manifest.version, 3);
  assert.equal(manifest.artifacts.length, 4);
  assert.ok(manifest.artifacts.every((artifact) => artifact.category));
});

test('installArtifacts rejects a manifest that remaps a managed source', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);

  const otherSource = path.join(fixture.wshobsonDir, 'agents', 'other-agent.md');
  fs.writeFileSync(otherSource, '---\nmodel: fcc/sonnet-5\n---\n\nOther\n');
  const manifest = JSON.parse(fs.readFileSync(fixture.manifestPath, 'utf8'));
  manifest.artifacts[0].source = otherSource;
  fs.writeFileSync(fixture.manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  assert.throws(
    () => installArtifacts(fixture),
    /Invalid external agent collection manifest.*source/i,
  );
});

test('installArtifacts preserves rollback backups when restoration fails', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);

  const agentSource = path.join(fixture.wshobsonDir, 'agents', 'example-agent.md');
  const commandSource = path.join(fixture.wshobsonDir, 'commands', 'example-command.md');
  fs.unlinkSync(agentSource);
  fs.writeFileSync(agentSource, '---\nmodel: fcc/sonnet-5\n---\n\nNew agent\n');
  fs.unlinkSync(commandSource);
  fs.writeFileSync(commandSource, '---\ndescription: Example command\n---\n\nNew command\n');

  const fileSystem = {
    ...fs,
    renameSync(source, destination) {
      const sourceText = String(source);
      const destinationText = String(destination);
      if (
        sourceText.includes('.external-agent-collections-staging') &&
        destinationText.endsWith('example-command.md')
      ) {
        const error = new Error('injected publish failure');
        error.code = 'EIO';
        throw error;
      }
      if (
        sourceText.includes(path.join('backup', 'example-agent.md-')) &&
        destinationText.endsWith('example-agent.md')
      ) {
        const error = new Error('injected rollback failure');
        error.code = 'EIO';
        throw error;
      }
      return fs.renameSync(source, destination);
    },
  };

  let thrown;
  try {
    installArtifacts(fixture, { fileSystem });
  } catch (error) {
    thrown = error;
  }

  assert.ok(thrown);
  assert.match(thrown.message, /rollback/i);
  assert.equal(typeof thrown.recoveryPath, 'string');
  assert.equal(fs.existsSync(thrown.recoveryPath), true);
  assert.ok(
    fs.readdirSync(path.join(thrown.recoveryPath, 'backup')).some((entry) => entry.startsWith('example-agent.md-')),
  );
});

test('installArtifacts does not mutate installed files when the upstream source changes', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);
  const agentDestination = path.join(fixture.configDir, 'agents', 'example-agent.md');
  const agentSource = path.join(fixture.wshobsonDir, 'agents', 'example-agent.md');
  const original = fs.readFileSync(agentDestination, 'utf8');

  fs.writeFileSync(agentSource, '---\nmodel: fcc/sonnet-5\n---\n\nChanged upstream\n');

  assert.equal(fs.readFileSync(agentDestination, 'utf8'), original);
});

test('installArtifacts rejects unchanged destinations behind a junction parent', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);
  const outsideSkills = path.join(fixture.root, 'outside-skills');
  fs.renameSync(path.join(fixture.configDir, 'skills'), outsideSkills);
  fs.symlinkSync(outsideSkills, path.join(fixture.configDir, 'skills'), 'junction');

  assert.throws(
    () => installArtifacts(fixture),
    /reparse point|symbolic link/i,
  );
});

test('installArtifacts refuses to delete a user file forged into the manifest', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);
  const userFile = path.join(fixture.configDir, 'agents', 'user-agent.md');
  const userContents = 'local user agent\n';
  fs.writeFileSync(userFile, userContents);

  const manifest = JSON.parse(fs.readFileSync(fixture.manifestPath, 'utf8'));
  manifest.artifacts.push({
    kind: 'file',
    category: 'agent',
    source: path.join(fixture.wshobsonDir, 'agents', 'example-agent.md'),
    destination: userFile,
    sha256: require('node:crypto').createHash('sha256').update(userContents).digest('hex'),
  });
  fs.writeFileSync(fixture.manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  assert.throws(
    () => installArtifacts(fixture),
    /Invalid external agent collection manifest/,
  );
  assert.equal(fs.readFileSync(userFile, 'utf8'), userContents);
});

test('installArtifacts rolls back published files when manifest persistence fails', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);
  const originalManifest = fs.readFileSync(fixture.manifestPath, 'utf8');

  const agentSource = path.join(fixture.wshobsonDir, 'agents', 'example-agent.md');
  fs.unlinkSync(agentSource);
  fs.writeFileSync(agentSource, '---\nmodel: fcc/sonnet-5\n---\n\nNew agent\n');

  const fileSystem = {
    ...fs,
    writeFileSync(destination, data, ...rest) {
      if (typeof destination === 'number' && typeof data === 'string' && data.includes('"version"')) {
        const error = new Error('injected manifest write failure');
        error.code = 'EIO';
        throw error;
      }
      return fs.writeFileSync(destination, data, ...rest);
    },
  };

  assert.throws(
    () => installArtifacts(fixture, { fileSystem }),
    /injected manifest write failure/,
  );
  assert.match(fs.readFileSync(path.join(fixture.configDir, 'agents', 'example-agent.md'), 'utf8'), /Body/);
  assert.equal(fs.readFileSync(fixture.manifestPath, 'utf8'), originalManifest);
});

test('installArtifacts rolls back published files when stale removal fails', (t) => {
  const fixture = makeFixture(t);
  installArtifacts(fixture);
  const staleSkill = path.join(fixture.configDir, 'skills', 'example-skill');
  fs.rmSync(path.join(fixture.wshobsonDir, 'skills', 'example-skill'), { recursive: true, force: true });

  const agentSource = path.join(fixture.wshobsonDir, 'agents', 'example-agent.md');
  fs.unlinkSync(agentSource);
  fs.writeFileSync(agentSource, '---\nmodel: fcc/sonnet-5\n---\n\nNew agent\n');

  const fileSystem = {
    ...fs,
    renameSync(source, destination) {
      if (String(source) === staleSkill) {
        const error = new Error('injected stale removal failure');
        error.code = 'EIO';
        throw error;
      }
      return fs.renameSync(source, destination);
    },
  };

  assert.throws(
    () => installArtifacts(fixture, { fileSystem }),
    /injected stale removal failure/,
  );
  assert.match(fs.readFileSync(path.join(fixture.configDir, 'agents', 'example-agent.md'), 'utf8'), /Body/);
  assert.equal(fs.lstatSync(staleSkill).isSymbolicLink(), true);
});

test('run captures child output without using a shell', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opencode installer spaces-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const scriptPath = path.join(root, 'child script.js');
  fs.writeFileSync(
    scriptPath,
    "process.stdout.write(JSON.stringify({ ok: true })); process.stderr.write('diagnostic');",
  );

  const result = installer.run(process.execPath, [scriptPath], root);

  assert.equal(result.stdout, '{"ok":true}');
  assert.equal(result.stderr, 'diagnostic');
});

test('installer pins both reviewed upstream revisions', () => {
  assert.equal(installer.WSHOBSON_REVISION, 'e66c24f24d475dff3d34cc3042038b4003ced44e');
  assert.equal(installer.KARPATHY_REVISION, '2c606141936f1eeef17fa3043a72095b4765b9c2');
});

test('ensurePinnedRepository verifies origin before fetching the pinned revision', (t) => {
  assert.equal(typeof installer.ensurePinnedRepository, 'function');
  if (typeof installer.ensurePinnedRepository !== 'function') return;

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opencode pinned repository-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const repositoryPath = path.join(root, 'source repository');
  fs.mkdirSync(path.join(repositoryPath, '.git'), { recursive: true });

  const calls = [];
  const fakeRun = (command, args, cwd) => {
    calls.push({ command, args, cwd });
    if (args[0] === 'remote') {
      return { stdout: 'https://github.com/wshobson/agents.git\n', stderr: '' };
    }
    if (args[0] === 'status') {
      return { stdout: '', stderr: '' };
    }
    if (args[0] === 'rev-parse') {
      return { stdout: `${installer.WSHOBSON_REVISION}\n`, stderr: '' };
    }
    return { stdout: '', stderr: '' };
  };

  const result = installer.ensurePinnedRepository(
    'https://github.com/wshobson/agents.git',
    repositoryPath,
    installer.WSHOBSON_REVISION,
    { run: fakeRun, fileSystem: fs },
  );

  assert.equal(result.revision, installer.WSHOBSON_REVISION);
  assert.equal(calls[0].args[0], 'remote');
  assert.ok(calls.some((call) => call.args[0] === 'fetch' && call.args.includes(installer.WSHOBSON_REVISION)));
  assert.ok(calls.some((call) => call.args[0] === 'checkout' && call.args.includes('FETCH_HEAD')));
  assert.ok(calls.every((call) => call.cwd === repositoryPath || call.args[0] === 'init'));
});

test('ensurePinnedRepository rejects an unexpected origin before mutating the checkout', (t) => {
  assert.equal(typeof installer.ensurePinnedRepository, 'function');
  if (typeof installer.ensurePinnedRepository !== 'function') return;

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opencode pinned repository-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const repositoryPath = path.join(root, 'source repository');
  fs.mkdirSync(path.join(repositoryPath, '.git'), { recursive: true });

  const calls = [];
  const fakeRun = (command, args, cwd) => {
    calls.push({ command, args, cwd });
    return { stdout: 'https://github.com/untrusted/agents.git\n', stderr: '' };
  };

  assert.throws(
    () => installer.ensurePinnedRepository(
      'https://github.com/wshobson/agents.git',
      repositoryPath,
      installer.WSHOBSON_REVISION,
      { run: fakeRun, fileSystem: fs },
    ),
    /origin/i,
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].args[0], 'remote');
});

test('ensurePinnedRepository rejects a checkout that resolves to another revision', (t) => {
  assert.equal(typeof installer.ensurePinnedRepository, 'function');
  if (typeof installer.ensurePinnedRepository !== 'function') return;

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opencode pinned repository-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const repositoryPath = path.join(root, 'source repository');
  fs.mkdirSync(path.join(repositoryPath, '.git'), { recursive: true });

  const fakeRun = (command, args) => {
    if (args[0] === 'remote') {
      return { stdout: 'https://github.com/wshobson/agents.git\n', stderr: '' };
    }
    if (args[0] === 'rev-parse') {
      return { stdout: `${'0'.repeat(40)}\n`, stderr: '' };
    }
    return { stdout: '', stderr: '' };
  };

  assert.throws(
    () => installer.ensurePinnedRepository(
      'https://github.com/wshobson/agents.git',
      repositoryPath,
      installer.WSHOBSON_REVISION,
      { run: fakeRun, fileSystem: fs },
    ),
    /revision|commit/i,
  );
});

test('runCli prints help without running the installer or reporting an error', () => {
  const output = [];
  const errors = [];
  let installCalled = false;

  const result = installer.runCli(['--help'], {
    install: () => {
      installCalled = true;
      throw new Error('installer must not run for --help');
    },
    stdout: { log: (value) => output.push(value) },
    stderr: { log: (value) => errors.push(value) },
    setExitCode: () => {},
  });

  assert.equal(result, null);
  assert.equal(installCalled, false);
  assert.equal(output.length, 1);
  assert.match(output[0], /Usage: node scripts\/install-external-agent-collections\.js/);
  assert.deepEqual(errors, []);
});

test('runCli emits exactly one parseable JSON document in JSON mode', () => {
  assert.equal(typeof installer.runCli, 'function');
  if (typeof installer.runCli !== 'function') return;

  const output = [];
  const report = {
    configDir: 'C:\\config path',
    installed: 4,
    refreshed: 0,
    unchanged: 0,
    removed: 0,
    artifacts: 4,
    total: 4,
    warnings: [],
  };

  installer.runCli(['--json'], {
    install: () => report,
    stdout: { log: (value) => output.push(value) },
  });

  assert.equal(output.length, 1);
  assert.deepEqual(JSON.parse(output[0]), report);
});

test('parseArgs accepts explicit paths and rejects invalid arguments', () => {
  const options = installer.parseArgs([
    '--config-dir',
    'config path',
    '--home-dir',
    'home path',
    '--json',
  ]);

  assert.equal(options.configDir, path.resolve('config path'));
  assert.equal(options.homeDir, path.resolve('home path'));
  assert.equal(options.json, true);
  assert.throws(() => installer.parseArgs(['--config-dir']), /Missing value/);
  assert.throws(() => installer.parseArgs(['--unknown']), /Unknown argument/);
});

test('assertFccModels accepts the required models and reports missing ones', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opencode fcc config-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const configPath = path.join(root, 'opencode.json');

  fs.writeFileSync(configPath, JSON.stringify({
    providers: {
      fcc: {
        models: {
          'opus-4': {},
          'sonnet-5': {},
          'haiku-4-5': {},
          'fable-5': {},
        },
      },
    },
  }));
  assert.doesNotThrow(() => installer.assertFccModels(root));

  fs.writeFileSync(configPath, JSON.stringify({ providers: { fcc: { models: {} } } }));
  assert.throws(() => installer.assertFccModels(root), /missing required models/);
});

test('run reports a child failure with captured diagnostics', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opencode installer failure-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const scriptPath = path.join(root, 'failure.js');
  fs.writeFileSync(scriptPath, "process.stderr.write('boom'); process.exit(2);");

  assert.throws(
    () => installer.run(process.execPath, [scriptPath], root),
    /exit code 2: boom/,
  );
});

test('ensureGenerationWorktree creates and verifies a revision-specific worktree', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opencode generation worktree-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const repositoryPath = path.join(root, 'repository');
  const worktreePath = path.join(root, 'worktree', `wshobson-${'a'.repeat(40)}`);
  const calls = [];
  const fakeRun = (command, args, cwd) => {
    calls.push({ command, args, cwd });
    return { stdout: `${'a'.repeat(40)}\n`, stderr: '' };
  };

  const result = installer.ensureGenerationWorktree(
    repositoryPath,
    worktreePath,
    'a'.repeat(40),
    { run: fakeRun, fileSystem: fs },
  );

  assert.equal(result.path, worktreePath);
  assert.ok(calls.some((call) => call.args[0] === 'worktree' && call.args[1] === 'add'));
  assert.ok(calls.every((call) => call.cwd === repositoryPath || call.cwd === worktreePath));
});

test('ensureGenerationWorktree replaces a worktree at the wrong revision', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opencode generation worktree-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const repositoryPath = path.join(root, 'repository');
  const worktreePath = path.join(root, 'worktree');
  fs.mkdirSync(worktreePath, { recursive: true });
  let revisionChecks = 0;
  const fakeRun = () => {
    revisionChecks += 1;
    return {
      stdout: `${revisionChecks === 1 ? 'b'.repeat(40) : 'a'.repeat(40)}\n`,
      stderr: '',
    };
  };

  installer.ensureGenerationWorktree(
    repositoryPath,
    worktreePath,
    'a'.repeat(40),
    { run: fakeRun, fileSystem: fs },
  );

  assert.equal(fs.existsSync(worktreePath), false);
  assert.equal(revisionChecks, 3);
});

test('install pins both sources and installs from the isolated generation worktree', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opencode installer orchestration-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const configDir = path.join(root, 'config');
  const homeDir = path.join(root, 'home');
  fs.mkdirSync(path.join(configDir, 'agents'), { recursive: true });
  fs.mkdirSync(path.join(homeDir, 'agents', '.git'), { recursive: true });
  fs.mkdirSync(path.join(homeDir, 'andrej-karpathy-skills', '.git'), { recursive: true });
  fs.writeFileSync(path.join(configDir, 'opencode.json'), JSON.stringify({
    providers: {
      fcc: {
        models: {
          'opus-4': {},
          'sonnet-5': {},
          'haiku-4-5': {},
          'fable-5': {},
        },
      },
    },
  }));

  const calls = [];
  const fakeRun = (command, args, cwd) => {
    calls.push({ command, args, cwd });
    if (args[0] === 'remote') {
      const origin = cwd.endsWith('agents')
        ? 'https://github.com/wshobson/agents.git'
        : 'https://github.com/multica-ai/andrej-karpathy-skills.git';
      return { stdout: `${origin}\n`, stderr: '' };
    }
    const revision = cwd.includes('andrej-karpathy-skills')
      ? installer.KARPATHY_REVISION
      : installer.WSHOBSON_REVISION;
    if (args[0] === 'rev-parse') return { stdout: `${revision}\n`, stderr: '' };
    return { stdout: '', stderr: '' };
  };
  let installOptions;
  const report = installer.install(
    { configDir, homeDir },
    {
      run: fakeRun,
      fileSystem: fs,
      installArtifacts: (options) => {
        installOptions = options;
        return {
          installed: 4,
          refreshed: 0,
          removed: 0,
          unchanged: 0,
          artifacts: 4,
          total: 4,
          warnings: [],
        };
      },
    },
  );

  assert.equal(installOptions.legacyWshobsonDir, path.join(homeDir, 'agents', '.opencode'));
  assert.equal(report.revisions.wshobson, installer.WSHOBSON_REVISION);
  assert.equal(report.revisions.karpathy, installer.KARPATHY_REVISION);
  assert.ok(installOptions.wshobsonDir.includes(`wshobson-${installer.WSHOBSON_REVISION}`));
  assert.equal(installOptions.karpathySkillDir, path.join(homeDir, 'andrej-karpathy-skills', 'skills', 'karpathy-guidelines'));
  assert.ok(calls.some((call) => call.command === 'uv' && call.args.includes('tools/generate.py')));
  assert.ok(calls.some((call) => call.command === 'uv' && call.args.includes('tools/validate_generated.py')));
});

test('runCli emits human-readable output and keeps errors off stdout', () => {
  const output = [];
  const errors = [];
  const report = {
    configDir: 'C:\\config path',
    installed: 4,
    refreshed: 1,
    removed: 2,
    unchanged: 3,
  };

  installer.runCli([], {
    install: () => report,
    stdout: { log: (value) => output.push(value) },
    stderr: { log: (value) => errors.push(value) },
  });
  assert.equal(output.length, 2);
  assert.match(output[1], /Installed: 4; refreshed: 1; removed: 2; unchanged: 3/);

  installer.runCli([], {
    install: () => {
      throw new Error('expected failure');
    },
    stdout: { log: (value) => output.push(value) },
    stderr: { log: (value) => errors.push(value) },
    setExitCode: () => {},
  });
  assert.equal(output.length, 2);
  assert.match(errors.at(-1), /expected failure/);
});
