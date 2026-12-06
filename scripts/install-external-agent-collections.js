#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { installArtifacts } = require('./lib/external-agent-collections');

const WSHobsonRepository = 'https://github.com/wshobson/agents.git';
const KARPATHYRepository = 'https://github.com/multica-ai/andrej-karpathy-skills.git';
const WSHOBSON_REVISION = 'e66c24f24d475dff3d34cc3042038b4003ced44e';
const KARPATHY_REVISION = '2c606141936f1eeef17fa3043a72095b4765b9c2';

function showHelp() {
  console.log(`
Usage: node scripts/install-external-agent-collections.js [options]

Install and update the W. Shobson agent collection and the Andrej Karpathy
Guidelines skill into the global OpenCode configuration.

Options:
  --config-dir <path>  OpenCode config directory (default: ~/.config/opencode)
  --home-dir <path>    Parent directory for source repositories (default: ~)
  --json               Emit machine-readable output
  --help, -h           Show this help
`);
}

function parseArgs(argv) {
  const options = {
    configDir: path.join(os.homedir(), '.config', 'opencode'),
    homeDir: os.homedir(),
    json: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--config-dir') {
      options.configDir = argv[++index];
      if (!options.configDir) throw new Error('Missing value for --config-dir');
      continue;
    }
    if (argument === '--home-dir') {
      options.homeDir = argv[++index];
      if (!options.homeDir) throw new Error('Missing value for --home-dir');
      continue;
    }
    if (argument === '--json') {
      options.json = true;
      continue;
    }
    if (argument === '--help' || argument === '-h') {
      options.help = true;
      continue;
    }
    throw new Error(`Unknown argument: ${argument}`);
  }

  options.configDir = path.resolve(options.configDir);
  options.homeDir = path.resolve(options.homeDir);
  return options;
}

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const details = (result.stderr || result.stdout || '').trim();
    const suffix = details ? `: ${details}` : '';
    throw new Error(`${command} ${args.join(' ')} failed with exit code ${result.status}${suffix}`);
  }
  return {
    stdout: result.stdout || '',
    stderr: result.stderr || '',
  };
}

function normalizeOrigin(value) {
  return value.trim().replace(/[\\/]+$/, '').replace(/\.git$/i, '').toLowerCase();
}

function assertExpectedOrigin(repositoryUrl, repositoryPath, runCommand = run) {
  const result = runCommand('git', ['remote', 'get-url', 'origin'], repositoryPath);
  const actualOrigin = result.stdout.trim();
  if (normalizeOrigin(actualOrigin) !== normalizeOrigin(repositoryUrl)) {
    throw new Error(
      `Unexpected origin for ${repositoryPath}: expected ${repositoryUrl}, received ${actualOrigin || '<missing>'}`,
    );
  }
  return actualOrigin;
}

function ensurePinnedRepository(repositoryUrl, repositoryPath, revision, dependencies = {}) {
  const fileSystem = dependencies.fileSystem || fs;
  const runCommand = dependencies.run || run;

  if (!/^[a-f0-9]{40}$/i.test(revision)) {
    throw new Error(`Invalid pinned revision for ${repositoryUrl}: ${revision}`);
  }

  const isRepository = fileSystem.existsSync(path.join(repositoryPath, '.git'));
  if (!isRepository) {
    fileSystem.mkdirSync(path.dirname(repositoryPath), { recursive: true });
    runCommand('git', ['init', repositoryPath], path.dirname(repositoryPath));
    runCommand('git', ['remote', 'add', 'origin', repositoryUrl], repositoryPath);
  }

  assertExpectedOrigin(repositoryUrl, repositoryPath, runCommand);

  const status = runCommand('git', ['status', '--porcelain'], repositoryPath);
  if (status.stdout.trim()) {
    throw new Error(`Refusing to modify a checkout with uncommitted changes: ${repositoryPath}`);
  }

  runCommand('git', ['fetch', '--no-tags', 'origin', revision], repositoryPath);
  runCommand('git', ['checkout', '--detach', 'FETCH_HEAD'], repositoryPath);

  const resolved = runCommand('git', ['rev-parse', 'HEAD'], repositoryPath);
  const actualRevision = resolved.stdout.trim();
  if (actualRevision.toLowerCase() !== revision.toLowerCase()) {
    throw new Error(
      `Pinned revision mismatch for ${repositoryPath}: expected ${revision}, received ${actualRevision || '<unknown>'}`,
    );
  }

  return {
    path: repositoryPath,
    revision,
    origin: repositoryUrl,
  };
}

function ensureGenerationWorktree(repositoryPath, worktreePath, revision, dependencies = {}) {
  const fileSystem = dependencies.fileSystem || fs;
  const runCommand = dependencies.run || run;

  fileSystem.mkdirSync(path.dirname(worktreePath), { recursive: true });
  if (fileSystem.existsSync(worktreePath)) {
    const resolved = runCommand('git', ['rev-parse', 'HEAD'], worktreePath);
    if (resolved.stdout.trim().toLowerCase() !== revision.toLowerCase()) {
      fileSystem.rmSync(worktreePath, { recursive: true, force: true });
      runCommand(
        'git',
        ['worktree', 'add', '--detach', worktreePath, revision],
        repositoryPath,
      );
    }
  } else {
    runCommand(
      'git',
      ['worktree', 'add', '--detach', worktreePath, revision],
      repositoryPath,
    );
  }

  const resolved = runCommand('git', ['rev-parse', 'HEAD'], worktreePath);
  if (resolved.stdout.trim().toLowerCase() !== revision.toLowerCase()) {
    throw new Error(
      `Generation worktree revision mismatch: expected ${revision}, received ${resolved.stdout.trim() || '<unknown>'}`,
    );
  }

  return {
    path: worktreePath,
    revision,
  };
}

function assertFccModels(configDir) {
  const configPath = path.join(configDir, 'opencode.json');
  if (!fs.existsSync(configPath)) {
    throw new Error(`OpenCode config not found: ${configPath}`);
  }
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const models = config.providers && config.providers.fcc && config.providers.fcc.models;
  const required = ['opus-4', 'sonnet-5', 'haiku-4-5', 'fable-5'];
  const missing = required.filter((model) => !models || !models[model]);
  if (missing.length > 0) {
    throw new Error(`OpenCode fcc provider is missing required models: ${missing.join(', ')}`);
  }
}

function install(options, dependencies = {}) {
  const runCommand = dependencies.run || run;
  const fileSystem = dependencies.fileSystem || fs;
  const installArtifactsFunction = dependencies.installArtifacts || installArtifacts;

  const wshobsonRepository = path.join(options.homeDir, 'agents');
  const karpathyRepository = path.join(options.homeDir, 'andrej-karpathy-skills');
  const generationRoot = path.join(
    options.configDir,
    'cache',
    'external-agent-collections',
    'worktrees',
    `wshobson-${WSHOBSON_REVISION}`,
  );

  assertFccModels(options.configDir);
  ensurePinnedRepository(
    WSHobsonRepository,
    wshobsonRepository,
    WSHOBSON_REVISION,
    { run: runCommand, fileSystem },
  );
  ensurePinnedRepository(
    KARPATHYRepository,
    karpathyRepository,
    KARPATHY_REVISION,
    { run: runCommand, fileSystem },
  );
  const generationWorktree = ensureGenerationWorktree(
    wshobsonRepository,
    generationRoot,
    WSHOBSON_REVISION,
    { run: runCommand, fileSystem },
  );

  runCommand(
    'uv',
    [
      'run',
      '--project',
      'plugins/plugin-eval',
      'python',
      'tools/generate.py',
      '--harness',
      'opencode',
      '--all',
      '--prune',
    ],
    generationWorktree.path,
  );
  runCommand(
    'uv',
    [
      'run',
      '--project',
      'plugins/plugin-eval',
      'python',
      'tools/validate_generated.py',
      '--harness',
      'opencode',
      '--strict',
    ],
    generationWorktree.path,
  );

  const report = installArtifactsFunction({
    configDir: options.configDir,
    wshobsonDir: path.join(generationWorktree.path, '.opencode'),
    legacyWshobsonDir: path.join(wshobsonRepository, '.opencode'),
    karpathySkillDir: path.join(karpathyRepository, 'skills', 'karpathy-guidelines'),
  });

  return {
    configDir: options.configDir,
    repositories: {
      wshobson: wshobsonRepository,
      karpathy: karpathyRepository,
    },
    revisions: {
      wshobson: WSHOBSON_REVISION,
      karpathy: KARPATHY_REVISION,
    },
    generationWorktree: generationWorktree.path,
    ...report,
  };
}

function runCli(argv, dependencies = {}) {
  const stdout = dependencies.stdout || process.stdout;
  const stderr = dependencies.stderr || process.stderr;
  const installFunction = dependencies.install || install;
  const write = (stream, value) => {
    if (typeof stream.write === 'function') {
      stream.write(value);
      return;
    }
    if (typeof stream.log === 'function') {
      stream.log(value);
      return;
    }
    throw new Error('Output stream must provide write() or log()');
  };

  try {
    const options = parseArgs(argv);
    if (options.help) {
      write(stdout, showHelp());
      return null;
    }
    const report = installFunction(options);
    if (options.json) {
      write(stdout, `${JSON.stringify(report, null, 2)}\n`);
      return report;
    }
    write(stdout, `Installed external agent collections into ${report.configDir}\n`);
    write(
      stdout,
      `Installed: ${report.installed}; refreshed: ${report.refreshed}; removed: ${report.removed}; unchanged: ${report.unchanged}\n`,
    );
    return report;
  } catch (error) {
    write(stderr, `Error: ${error.message}\n`);
    if (!dependencies.setExitCode) process.exitCode = 1;
    return null;
  }
}

if (require.main === module) runCli(process.argv.slice(2));

module.exports = {
  KARPATHYRepository,
  KARPATHY_REVISION,
  WSHOBSON_REVISION,
  WSHobsonRepository,
  assertFccModels,
  ensureGenerationWorktree,
  ensurePinnedRepository,
  install,
  parseArgs,
  run,
  runCli,
};
