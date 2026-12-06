'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const MANIFEST_VERSION = 3;
const SUPPORTED_MANIFEST_VERSIONS = new Set([1, MANIFEST_VERSION]);

const MODEL_MAP = Object.freeze({
  'anthropic/claude-opus-4-8': 'fcc/opus-4',
  'anthropic/claude-sonnet-5': 'fcc/sonnet-5',
  'anthropic/claude-haiku-4-5': 'fcc/haiku-4-5',
  'anthropic/claude-fable-5': 'fcc/fable-5',
});

function pathKey(value) {
  const resolved = path.resolve(value);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function isInside(parent, child) {
  const relative = path.relative(pathKey(parent), pathKey(child));
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

function isDirectChild(file, parent) {
  return pathKey(path.dirname(file)) === pathKey(parent);
}

function pathExists(fileSystem, target) {
  try {
    fileSystem.lstatSync(target);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

function rewriteFrontmatterModelLine(line, modelMap) {
  const match = line.match(
    /^(\s*model\s*:\s*)(?:"([^"]*)"|'([^']*)'|([^#\s][^#]*?))(\s*(?:#.*)?)$/,
  );
  if (!match) return line;

  const value = (match[2] ?? match[3] ?? match[4]).trim();
  const replacement = modelMap[value];
  if (!replacement) return line;

  const prefix = match[1];
  const suffix = match[5];
  if (match[2] !== undefined) return `${prefix}"${replacement}"${suffix}`;
  if (match[3] !== undefined) return `${prefix}'${replacement}'${suffix}`;
  return `${prefix}${replacement}${suffix}`;
}

function rewriteAgentModels(content, modelMap = MODEL_MAP) {
  const frontmatter = content.match(/^---\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)(?=\r?\n|$)/);
  if (!frontmatter) return content;

  const newline = content.includes('\r\n') ? '\r\n' : '\n';
  const rewritten = frontmatter[1]
    .split(/\r?\n/)
    .map((line) => rewriteFrontmatterModelLine(line, modelMap))
    .join(newline);

  return content.replace(frontmatter[1], rewritten);
}

function sha256Buffer(content) {
  return crypto.createHash('sha256').update(content).digest('hex');
}

function sha256File(fileSystem, file) {
  return sha256Buffer(fileSystem.readFileSync(file));
}

function manifestError(message) {
  throw new Error(`Invalid external agent collection manifest: ${message}`);
}

function inferCategory(destination, configDir) {
  const parent = pathKey(path.dirname(destination));
  if (parent === pathKey(path.join(configDir, 'agents'))) return 'agent';
  if (parent === pathKey(path.join(configDir, 'commands'))) return 'command';
  if (parent === pathKey(path.join(configDir, 'skills'))) return 'skill';
  return null;
}

function buildRoots(configDir, wshobsonDir, karpathySkillDir, legacyWshobsonDir = null) {
  const managedRoot = path.join(configDir, 'cache', 'external-agent-collections', 'artifacts');
  return {
    agents: path.join(wshobsonDir, 'agents'),
    commands: path.join(wshobsonDir, 'commands'),
    skills: path.join(wshobsonDir, 'skills'),
    karpathySkillDir,
    legacyAgents: legacyWshobsonDir ? path.join(legacyWshobsonDir, 'agents') : null,
    legacyCommands: legacyWshobsonDir ? path.join(legacyWshobsonDir, 'commands') : null,
    legacySkills: legacyWshobsonDir ? path.join(legacyWshobsonDir, 'skills') : null,
    managedAgents: path.join(managedRoot, 'agents'),
    managedCommands: path.join(managedRoot, 'commands'),
  };
}

function validateArtifact(artifact, configDir, roots, manifestVersion = MANIFEST_VERSION) {
  if (!artifact || typeof artifact !== 'object') {
    manifestError('artifact entries must be objects');
  }
  if (artifact.kind !== 'file' && artifact.kind !== 'junction') {
    manifestError(`unsupported artifact kind: ${artifact.kind}`);
  }
  if (!['agent', 'command', 'skill'].includes(artifact.category)) {
    manifestError(`unsupported artifact category: ${artifact.category}`);
  }
  if (typeof artifact.source !== 'string' || !path.isAbsolute(artifact.source)) {
    manifestError('artifact source must be an absolute path');
  }
  if (typeof artifact.destination !== 'string' || !path.isAbsolute(artifact.destination)) {
    manifestError('artifact destination must be an absolute path');
  }

  const source = path.resolve(artifact.source);
  const destination = path.resolve(artifact.destination);
  let upstreamSource;

  if (artifact.category === 'agent' || artifact.category === 'command') {
    if (artifact.kind !== 'file') {
      manifestError(`${artifact.category} artifacts must be files`);
    }

    const upstreamRoot = artifact.category === 'agent' ? roots.agents : roots.commands;
    const legacyUpstreamRoot = artifact.category === 'agent' ? roots.legacyAgents : roots.legacyCommands;
    const managedRoot = artifact.category === 'agent' ? roots.managedAgents : roots.managedCommands;
    const destinationRoot = path.join(configDir, artifact.category === 'agent' ? 'agents' : 'commands');

    if (manifestVersion === 1) {
      upstreamSource = source;
      const isCurrentSource = isDirectChild(source, upstreamRoot);
      const isLegacySource = legacyUpstreamRoot && isDirectChild(source, legacyUpstreamRoot);
      if (!isCurrentSource && !isLegacySource) {
        manifestError(`${artifact.category} source is outside its collection: ${source}`);
      }
    } else {
      if (typeof artifact.upstreamSource !== 'string' || !path.isAbsolute(artifact.upstreamSource)) {
        manifestError(`${artifact.category} upstreamSource must be an absolute path`);
      }
      upstreamSource = path.resolve(artifact.upstreamSource);
      if (!isDirectChild(upstreamSource, upstreamRoot)) {
        manifestError(`${artifact.category} upstreamSource is outside its collection: ${upstreamSource}`);
      }
      if (!isDirectChild(source, managedRoot)) {
        manifestError(`${artifact.category} managed source is outside the managed store: ${source}`);
      }
      if (!/^[a-f0-9]{64}$/.test(artifact.sha256 || '')) {
        manifestError(`invalid file digest for ${destination}`);
      }
      if (path.basename(source).toLowerCase() !== `${artifact.sha256}.md`.toLowerCase()) {
        manifestError(`managed source filename does not match its digest: ${source}`);
      }
    }

    if (!isDirectChild(destination, destinationRoot)) {
      manifestError(`${artifact.category} destination is outside the ${artifact.category} namespace: ${destination}`);
    }
    if (!source.endsWith('.md') || !destination.endsWith('.md')) {
      manifestError(`${artifact.category} artifacts must use .md files`);
    }
    if (path.basename(upstreamSource) !== path.basename(destination)) {
      manifestError(`${artifact.category} source does not match its destination name: ${upstreamSource}`);
    }
  } else {
    if (artifact.kind !== 'junction') manifestError('skill artifacts must be junctions');
    const isWshobsonSkill = isDirectChild(source, roots.skills);
    const isApprovedLegacySkill =
      manifestVersion === 1 &&
      roots.legacySkills !== null &&
      isDirectChild(source, roots.legacySkills);
    const isKarpathySkill = pathKey(source) === pathKey(roots.karpathySkillDir);
    if (!isWshobsonSkill && !isApprovedLegacySkill && !isKarpathySkill) {
      manifestError(`skill source is outside the approved collections: ${source}`);
    }
    if (!isDirectChild(destination, path.join(configDir, 'skills'))) {
      manifestError(`skill destination is outside the skills namespace: ${destination}`);
    }
    if (path.basename(source) !== path.basename(destination)) {
      manifestError(`skill source does not match its destination name: ${source}`);
    }
  }

  return {
    ...artifact,
    source,
    destination,
    upstreamSource,
    manifestVersion,
  };
}

function readManifest(fileSystem, manifestPath, configDir, roots) {
  if (!pathExists(fileSystem, manifestPath)) {
    return { version: MANIFEST_VERSION, updatedAt: null, artifacts: [] };
  }

  let manifest;
  try {
    manifest = JSON.parse(fileSystem.readFileSync(manifestPath, 'utf8'));
  } catch (error) {
    manifestError(`cannot parse ${manifestPath}: ${error.message}`);
  }

  if (!SUPPORTED_MANIFEST_VERSIONS.has(manifest.version)) {
    manifestError(`unsupported version: ${manifest.version}`);
  }
  if (!Array.isArray(manifest.artifacts)) {
    manifestError('artifacts must be an array');
  }

  const seenDestinations = new Set();
  const artifacts = manifest.artifacts.map((rawArtifact) => {
    const candidate = rawArtifact && typeof rawArtifact === 'object' ? { ...rawArtifact } : rawArtifact;
    if (candidate && candidate.category === undefined) {
      candidate.category = inferCategory(candidate.destination, configDir);
    }
    const artifact = validateArtifact(candidate, configDir, roots, manifest.version);
    const destinationKey = pathKey(artifact.destination);
    if (seenDestinations.has(destinationKey)) {
      manifestError(`duplicate destination: ${artifact.destination}`);
    }
    seenDestinations.add(destinationKey);
    return artifact;
  });

  return {
    version: manifest.version,
    updatedAt: manifest.updatedAt || null,
    artifacts,
  };
}

function manifestArtifactRecord(artifact) {
  return {
    kind: artifact.kind,
    category: artifact.category,
    source: artifact.source,
    destination: artifact.destination,
    ...(artifact.kind === 'file'
      ? {
          upstreamSource: artifact.upstreamSource,
          sha256: artifact.sha256,
        }
      : {}),
  };
}

function canonicalManifestArtifacts(artifacts) {
  return artifacts
    .map(manifestArtifactRecord)
    .sort((left, right) => left.destination.localeCompare(right.destination));
}

function manifestArtifactsEqual(left, right) {
  return JSON.stringify(canonicalManifestArtifacts(left)) === JSON.stringify(canonicalManifestArtifacts(right));
}

function writeManifestAtomic(fileSystem, manifestPath, artifacts) {
  const manifest = {
    version: MANIFEST_VERSION,
    updatedAt: new Date().toISOString(),
    artifacts: canonicalManifestArtifacts(artifacts),
  };

  fileSystem.mkdirSync(path.dirname(manifestPath), { recursive: true });
  const temporaryPath = `${manifestPath}.tmp-${process.pid}-${crypto.randomUUID()}`;
  let descriptor;
  try {
    descriptor = fileSystem.openSync(temporaryPath, 'wx');
    fileSystem.writeFileSync(descriptor, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    fileSystem.fsyncSync(descriptor);
    fileSystem.closeSync(descriptor);
    descriptor = undefined;
    fileSystem.renameSync(temporaryPath, manifestPath);
  } catch (error) {
    if (descriptor !== undefined) fileSystem.closeSync(descriptor);
    try {
      fileSystem.rmSync(temporaryPath, { force: true });
    } catch {
      // Preserve the original write error.
    }
    throw error;
  }
}

function writeManagedFileAtomic(fileSystem, managedPath, content) {
  fileSystem.mkdirSync(path.dirname(managedPath), { recursive: true });
  const temporaryPath = `${managedPath}.tmp-${process.pid}-${crypto.randomUUID()}`;
  let descriptor;
  try {
    descriptor = fileSystem.openSync(temporaryPath, 'wx');
    fileSystem.writeFileSync(descriptor, content, 'utf8');
    fileSystem.fsyncSync(descriptor);
    fileSystem.closeSync(descriptor);
    descriptor = undefined;
    fileSystem.renameSync(temporaryPath, managedPath);
  } catch (error) {
    if (descriptor !== undefined) fileSystem.closeSync(descriptor);
    try {
      fileSystem.rmSync(temporaryPath, { force: true });
    } catch {
      // Preserve the original managed-file write error.
    }
    throw error;
  }
}

function prepareManagedFile(fileSystem, roots, category, upstreamSource, content) {
  const digest = sha256Buffer(content);
  const managedRoot = category === 'agent' ? roots.managedAgents : roots.managedCommands;
  const managedPath = path.join(managedRoot, `${digest}.md`);

  if (pathExists(fileSystem, managedPath)) {
    const stats = fileSystem.lstatSync(managedPath);
    if (stats.isSymbolicLink() || !stats.isFile()) {
      throw new Error(`Managed artifact source must be a regular file: ${managedPath}`);
    }
    if (sha256File(fileSystem, managedPath) !== digest) {
      throw new Error(`Managed artifact cache is corrupt: ${managedPath}`);
    }
  } else {
    writeManagedFileAtomic(fileSystem, managedPath, content);
  }

  return {
    path: managedPath,
    sha256: digest,
  };
}

function removeTreeNoFollow(fileSystem, target) {
  if (!pathExists(fileSystem, target)) return;

  const stats = fileSystem.lstatSync(target);
  if (stats.isSymbolicLink() || !stats.isDirectory()) {
    fileSystem.unlinkSync(target);
    return;
  }

  for (const entry of fileSystem.readdirSync(target, { withFileTypes: true })) {
    removeTreeNoFollow(fileSystem, path.join(target, entry.name));
  }
  fileSystem.rmdirSync(target);
}

function assertSafeDestinationParent(fileSystem, configDir, destination) {
  const root = path.resolve(configDir);
  const parent = path.resolve(path.dirname(destination));
  const relative = path.relative(pathKey(root), pathKey(parent));
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Refusing to write outside the config directory: ${destination}`);
  }

  if (!pathExists(fileSystem, root)) {
    throw new Error(`OpenCode config directory does not exist: ${root}`);
  }

  let current = parent;
  const ancestors = [];
  while (pathKey(current) !== pathKey(root)) {
    ancestors.push(current);
    const next = path.dirname(current);
    if (pathKey(next) === pathKey(current)) {
      throw new Error(`Invalid destination parent: ${parent}`);
    }
    current = next;
  }

  for (const ancestor of ancestors) {
    if (!pathExists(fileSystem, ancestor)) continue;
    const stats = fileSystem.lstatSync(ancestor);
    if (stats.isSymbolicLink()) {
      throw new Error(`Refusing to write through a symbolic link or reparse point: ${ancestor}`);
    }
  }

  let existingParent = parent;
  while (!pathExists(fileSystem, existingParent)) {
    const next = path.dirname(existingParent);
    if (pathKey(next) === pathKey(existingParent)) break;
    existingParent = next;
  }

  const realRoot = fileSystem.realpathSync(root);
  const realParent = fileSystem.realpathSync(existingParent);
  if (pathKey(realParent) !== pathKey(realRoot) && !isInside(realRoot, realParent)) {
    throw new Error(`Refusing to write outside the resolved config directory: ${destination}`);
  }
}

function ensureDestinationParent(fileSystem, configDir, destination) {
  assertSafeDestinationParent(fileSystem, configDir, destination);
  fileSystem.mkdirSync(path.dirname(destination), { recursive: true });
  assertSafeDestinationParent(fileSystem, configDir, destination);
}

function sameFile(fileSystem, left, right) {
  try {
    const leftStats = fileSystem.statSync(left);
    const rightStats = fileSystem.statSync(right);
    return leftStats.dev === rightStats.dev && leftStats.ino === rightStats.ino;
  } catch {
    return false;
  }
}

function normalizeJunctionTarget(target) {
  let resolved = path.resolve(target);
  if (resolved.startsWith('\\\\?\\')) {
    resolved = path.resolve(resolved.slice(4));
  }
  return pathKey(resolved);
}

function junctionMatchesSource(fileSystem, destination, source) {
  try {
    const stats = fileSystem.lstatSync(destination);
    if (!stats.isSymbolicLink()) return false;
    return normalizeJunctionTarget(fileSystem.readlinkSync(destination)) === pathKey(source);
  } catch {
    return false;
  }
}

function artifactMatches(fileSystem, artifact, destination) {
  if (!pathExists(fileSystem, destination)) return false;

  if (artifact.kind === 'file') {
    const destinationStats = fileSystem.lstatSync(destination);
    if (destinationStats.isSymbolicLink() || !destinationStats.isFile()) return false;
    if (!pathExists(fileSystem, artifact.source)) return false;
    if (!sameFile(fileSystem, destination, artifact.source)) return false;
    if (artifact.manifestVersion === 1) return true;
    if (!artifact.sha256) return false;
    return (
      sha256File(fileSystem, destination) === artifact.sha256 &&
      sha256File(fileSystem, artifact.source) === artifact.sha256
    );
  }

  return junctionMatchesSource(fileSystem, destination, artifact.source);
}

function canRemainUnchanged(fileSystem, previous, next, destination) {
  if (!previous || previous.kind !== next.kind || previous.category !== next.category) {
    return false;
  }
  if (next.kind === 'junction') {
    return (
      pathKey(previous.source) === pathKey(next.source) &&
      junctionMatchesSource(fileSystem, destination, next.source)
    );
  }
  if (previous.manifestVersion !== MANIFEST_VERSION) return false;
  return (
    pathKey(previous.upstreamSource) === pathKey(next.upstreamSource) &&
    artifactMatches(fileSystem, next, destination)
  );
}

function collectArtifacts(fileSystem, { configDir, wshobsonDir, karpathySkillDir, legacyWshobsonDir }) {
  const roots = buildRoots(configDir, wshobsonDir, karpathySkillDir, legacyWshobsonDir);

  for (const directory of [roots.agents, roots.commands, roots.skills, roots.karpathySkillDir]) {
    if (!fileSystem.existsSync(directory)) {
      throw new Error(`Generated OpenCode artifact directory does not exist: ${directory}`);
    }
  }

  const artifacts = [];
  const destinations = new Set();

  function addArtifact(artifact) {
    const destinationKey = pathKey(artifact.destination);
    if (destinations.has(destinationKey)) {
      throw new Error(`Duplicate generated artifact destination: ${artifact.destination}`);
    }
    destinations.add(destinationKey);
    artifacts.push(artifact);
  }

  for (const file of fileSystem.readdirSync(roots.agents, { withFileTypes: true })) {
    if (!file.isFile() || !file.name.endsWith('.md')) continue;
    const upstreamSource = path.join(roots.agents, file.name);
    const rewritten = rewriteAgentModels(fileSystem.readFileSync(upstreamSource, 'utf8'));
    const managed = prepareManagedFile(fileSystem, roots, 'agent', upstreamSource, rewritten);
    addArtifact({
      kind: 'file',
      category: 'agent',
      source: managed.path,
      upstreamSource,
      destination: path.join(configDir, 'agents', file.name),
      sha256: managed.sha256,
    });
  }

  for (const file of fileSystem.readdirSync(roots.commands, { withFileTypes: true })) {
    if (!file.isFile() || !file.name.endsWith('.md')) continue;
    const upstreamSource = path.join(roots.commands, file.name);
    const content = fileSystem.readFileSync(upstreamSource, 'utf8');
    const managed = prepareManagedFile(fileSystem, roots, 'command', upstreamSource, content);
    addArtifact({
      kind: 'file',
      category: 'command',
      source: managed.path,
      upstreamSource,
      destination: path.join(configDir, 'commands', file.name),
      sha256: managed.sha256,
    });
  }

  for (const directory of fileSystem.readdirSync(roots.skills, { withFileTypes: true })) {
    if (!directory.isDirectory()) continue;
    const source = path.join(roots.skills, directory.name);
    addArtifact({
      kind: 'junction',
      category: 'skill',
      source,
      destination: path.join(configDir, 'skills', directory.name),
    });
  }

  addArtifact({
    kind: 'junction',
    category: 'skill',
    source: roots.karpathySkillDir,
    destination: path.join(configDir, 'skills', 'karpathy-guidelines'),
  });

  return { artifacts, roots };
}

function stageArtifacts(fileSystem, artifacts, stagingRoot) {
  const newRoot = path.join(stagingRoot, 'new');
  const backupRoot = path.join(stagingRoot, 'backup');
  fileSystem.mkdirSync(newRoot, { recursive: true });
  fileSystem.mkdirSync(backupRoot, { recursive: true });

  return artifacts.map((artifact, index) => {
    const stagePath = path.join(newRoot, `${String(index).padStart(4, '0')}-${path.basename(artifact.destination)}`);
    try {
      if (artifact.kind === 'file') {
        fileSystem.linkSync(artifact.source, stagePath);
      } else {
        fileSystem.symlinkSync(artifact.source, stagePath, 'junction');
      }
    } catch (error) {
      throw new Error(`Unable to stage ${artifact.destination}: ${error.message}`, { cause: error });
    }
    return { artifact, stagePath };
  });
}

function restoreBackup(fileSystem, backup) {
  if (!pathExists(fileSystem, backup.backupPath)) return;
  if (pathExists(fileSystem, backup.destination)) {
    fileSystem.rmSync(backup.destination, { force: true });
  }
  fileSystem.renameSync(backup.backupPath, backup.destination);
}

function rollbackPublishedArtifacts(fileSystem, published, backups) {
  const errors = [];

  for (const { destination } of [...published].reverse()) {
    try {
      if (pathExists(fileSystem, destination)) {
        fileSystem.rmSync(destination, { force: true });
      }
    } catch (error) {
      errors.push({ destination, message: error.message });
    }
  }

  for (const backup of [...backups].reverse()) {
    try {
      restoreBackup(fileSystem, backup);
    } catch (error) {
      errors.push({ destination: backup.destination, message: error.message });
    }
  }

  return errors;
}

function installArtifacts(options, dependencies = {}) {
  const fileSystem = dependencies.fileSystem || fs;
  const {
    configDir,
    wshobsonDir,
    karpathySkillDir,
    legacyWshobsonDir = null,
    manifestPath = path.join(configDir, 'cache', 'external-agent-collections.json'),
  } = options;

  const resolvedConfigDir = path.resolve(configDir);
  const resolvedManifestPath = path.resolve(manifestPath);
  fileSystem.mkdirSync(resolvedConfigDir, { recursive: true });

  const { artifacts: nextArtifacts, roots } = collectArtifacts(fileSystem, {
    configDir: resolvedConfigDir,
    wshobsonDir,
    karpathySkillDir,
    legacyWshobsonDir,
  });

  for (const artifact of nextArtifacts) {
    validateArtifact(artifact, resolvedConfigDir, roots, MANIFEST_VERSION);
  }

  const previousManifest = readManifest(
    fileSystem,
    resolvedManifestPath,
    resolvedConfigDir,
    roots,
  );
  const previousByDestination = new Map(
    previousManifest.artifacts.map((artifact) => [pathKey(artifact.destination), artifact]),
  );
  const nextByDestination = new Map(
    nextArtifacts.map((artifact) => [pathKey(artifact.destination), artifact]),
  );
  const staleArtifacts = previousManifest.artifacts.filter(
    (artifact) => !nextByDestination.has(pathKey(artifact.destination)),
  );

  for (const artifact of [...nextArtifacts, ...staleArtifacts]) {
    assertSafeDestinationParent(fileSystem, resolvedConfigDir, artifact.destination);
  }
  assertSafeDestinationParent(fileSystem, resolvedConfigDir, resolvedManifestPath);

  for (const artifact of nextArtifacts) {
    const destination = artifact.destination;
    if (!pathExists(fileSystem, destination)) continue;

    const previous = previousByDestination.get(pathKey(destination));
    if (!previous) {
      throw new Error(`Destination already exists and is not managed by this installer: ${destination}`);
    }
    if (!artifactMatches(fileSystem, previous, destination)) {
      throw new Error(`Destination no longer matches the managed artifact: ${destination}`);
    }
  }

  for (const previous of staleArtifacts) {
    if (!pathExists(fileSystem, previous.destination)) continue;
    if (!artifactMatches(fileSystem, previous, previous.destination)) {
      throw new Error(`Destination no longer matches the managed artifact: ${previous.destination}`);
    }
  }

  const cacheDir = path.join(resolvedConfigDir, 'cache');
  fileSystem.mkdirSync(cacheDir, { recursive: true });
  assertSafeDestinationParent(fileSystem, resolvedConfigDir, path.join(cacheDir, 'placeholder'));
  const stagingRoot = fileSystem.mkdtempSync(
    path.join(cacheDir, '.external-agent-collections-staging-'),
  );

  const published = [];
  const backups = [];
  let manifestCommitted = false;

  try {
    const staged = stageArtifacts(fileSystem, nextArtifacts, stagingRoot);
    const stagedByDestination = new Map(
      staged.map(({ artifact, stagePath }) => [pathKey(artifact.destination), stagePath]),
    );

    let installed = 0;
    let refreshed = 0;
    let unchanged = 0;
    let removed = 0;

    for (const artifact of nextArtifacts) {
      const destination = artifact.destination;
      const previous = previousByDestination.get(pathKey(destination));
      if (previous && canRemainUnchanged(fileSystem, previous, artifact, destination)) {
        unchanged += 1;
        continue;
      }

      ensureDestinationParent(fileSystem, resolvedConfigDir, destination);
      const stagePath = stagedByDestination.get(pathKey(destination));
      const backupPath = path.join(stagingRoot, 'backup', `${path.basename(destination)}-${published.length}`);

      if (pathExists(fileSystem, destination)) {
        fileSystem.renameSync(destination, backupPath);
        backups.push({ destination, backupPath });
      }
      try {
        fileSystem.renameSync(stagePath, destination);
      } catch (error) {
        const latestBackup = backups[backups.length - 1];
        if (latestBackup && latestBackup.destination === destination) {
          try {
            restoreBackup(fileSystem, latestBackup);
            backups.pop();
          } catch (restoreError) {
            error.restoreError = restoreError;
          }
        }
        throw error;
      }
      published.push({ destination, stagePath });
      if (previous) refreshed += 1;
      else installed += 1;
    }

    for (const previous of staleArtifacts) {
      if (!pathExists(fileSystem, previous.destination)) continue;

      ensureDestinationParent(fileSystem, resolvedConfigDir, previous.destination);
      const backupPath = path.join(
        stagingRoot,
        'backup',
        `stale-${path.basename(previous.destination)}-${backups.length}`,
      );
      fileSystem.renameSync(previous.destination, backupPath);
      backups.push({ destination: previous.destination, backupPath });
      removed += 1;
    }

    const manifestUnchanged =
      previousManifest.version === MANIFEST_VERSION &&
      manifestArtifactsEqual(previousManifest.artifacts, nextArtifacts);
    if (!manifestUnchanged) {
      writeManifestAtomic(fileSystem, resolvedManifestPath, nextArtifacts);
    }
    manifestCommitted = true;

    const warnings = [];
    try {
      removeTreeNoFollow(fileSystem, stagingRoot);
    } catch (error) {
      warnings.push(`Unable to remove staging directory ${stagingRoot}: ${error.message}`);
    }

    return {
      installed,
      refreshed,
      unchanged,
      removed,
      total: nextArtifacts.length,
      artifacts: nextArtifacts.length,
      warnings,
    };
  } catch (error) {
    if (!manifestCommitted) {
      const rollbackErrors = rollbackPublishedArtifacts(fileSystem, published, backups);
      if (rollbackErrors.length > 0) {
        const recoveryError = new Error(
          `Installation failed and rollback could not restore every artifact. Recovery files were retained at ${stagingRoot}. Original error: ${error.message}`,
          { cause: error },
        );
        recoveryError.recoveryPath = stagingRoot;
        recoveryError.rollbackErrors = rollbackErrors;
        throw recoveryError;
      }

      try {
        removeTreeNoFollow(fileSystem, stagingRoot);
      } catch (cleanupError) {
        error.cleanupWarning = `Unable to remove staging directory ${stagingRoot}: ${cleanupError.message}`;
      }
    }
    throw error;
  }
}

module.exports = {
  MANIFEST_VERSION,
  MODEL_MAP,
  installArtifacts,
  readManifest,
  rewriteAgentModels,
  validateArtifact,
};
