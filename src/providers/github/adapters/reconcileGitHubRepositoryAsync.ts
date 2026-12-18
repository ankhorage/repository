import { spawn } from 'node:child_process';
import { lstat } from 'node:fs/promises';
import { resolve } from 'node:path';

import type {
  GitHubRepositoryTarget,
  GitInitialPublicationState,
  GitRepositorySynchronizationState,
} from '../ports/GitHubRepositoryGateway.js';

import type { GhResult, GhRunner } from './createGhCliRepositoryGateway.js';
import { sanitizeGhError } from './ghCliJson.js';

type GitRunner = (projectPath: string, args: readonly string[]) => Promise<GhResult>;

/*** Inspect local Git initialization and the optional origin without provider mutation. */
export async function inspectLocalGitRepositoryAsync(
  projectPath: string,
  gitRunner: GitRunner = runGitAsync,
): Promise<{
  readonly exists: boolean;
  readonly fetchOriginUrls: readonly string[];
  readonly pushOriginUrls: readonly string[];
  readonly root?: string;
}> {
  const root = await readGitRootAsync(projectPath, gitRunner);
  if (root === undefined) return { exists: false, fetchOriginUrls: [], pushOriginUrls: [] };
  const fetchOriginUrls = await readOptionalGitValuesAsync(projectPath, gitRunner, [
    'remote',
    'get-url',
    '--all',
    'origin',
  ]);
  const pushOriginUrls = await readOptionalGitValuesAsync(projectPath, gitRunner, [
    'remote',
    'get-url',
    '--push',
    '--all',
    'origin',
  ]);
  return {
    exists: true,
    root,
    fetchOriginUrls,
    pushOriginUrls,
  };
}

/*** Initialize local Git only when reconciliation has already cleared every identity conflict. */
export async function initializeLocalGitRepositoryAsync(projectPath: string): Promise<void> {
  await runGitAsync(projectPath, ['init']);
}

/*** Add the sole canonical GitHub origin without rewriting a pre-existing remote. */
export async function setLocalGitOriginAsync(projectPath: string, url: string): Promise<void> {
  await runGitAsync(projectPath, ['remote', 'add', 'origin', url]);
}

/*** Inspect native initial-publication recovery state without changing the worktree or remote. */
export async function inspectInitialGitPublicationAsync(
  projectPath: string,
  authorizedPaths: readonly string[],
): Promise<GitInitialPublicationState> {
  const [identityConfigured, localBranch, stagedPaths, remoteBranches, head] = await Promise.all([
    hasGitIdentityAsync(projectPath),
    readLocalBranchAsync(projectPath),
    readGitPathsAsync(projectPath, ['diff', '--cached', '--name-only', '-z']),
    readRemoteBranchesAsync(projectPath),
    readHeadAsync(projectPath),
  ]);
  if (head === undefined)
    return {
      identityConfigured,
      localBranch,
      historyCommitCount: 0,
      headCommitPaths: [],
      headMatchesAuthorizedFiles: false,
      stagedPaths,
      remoteBranches,
    };
  const [historyCommitCount, headCommitMessage, headCommitPaths, headMatchesAuthorizedFiles] =
    await Promise.all([
      readHistoryCommitCountAsync(projectPath),
      runGitAsync(projectPath, ['log', '-1', '--format=%B']).then((result) => result.stdout.trim()),
      readGitPathsAsync(projectPath, [
        'diff-tree',
        '--root',
        '--no-commit-id',
        '--name-only',
        '-r',
        '-z',
        'HEAD',
      ]),
      matchesHeadAuthorizedFilesAsync(projectPath, authorizedPaths),
    ]);
  return {
    identityConfigured,
    localBranch,
    headCommitSha: head,
    historyCommitCount,
    headCommitMessage,
    headCommitPaths,
    headMatchesAuthorizedFiles,
    stagedPaths,
    remoteBranches,
  };
}

/*** Stage only the validated allowlist and create one native initial commit. */
export async function createInitialGitCommitAsync(
  projectPath: string,
  message: string,
  branch: string,
  paths: readonly string[],
): Promise<string> {
  const fileStats = await Promise.all(paths.map((path) => lstat(resolve(projectPath, path))));
  if (fileStats.some((entry) => !entry.isFile())) {
    throw new Error('Initial publication paths must each identify a regular file.');
  }
  await runGitAsync(projectPath, ['switch', '-c', branch]);
  await runGitAsync(projectPath, ['add', '--', ...paths.map((path) => `:(literal)${path}`)]);
  const stagedPaths = await readGitPathsAsync(projectPath, [
    'diff',
    '--cached',
    '--name-only',
    '-z',
  ]);
  if (!samePaths(stagedPaths, paths)) {
    throw new Error('Staged files do not match the authorized initial publication paths.');
  }
  await runGitAsync(projectPath, ['commit', '-m', message]);
  return (await runGitAsync(projectPath, ['rev-parse', 'HEAD'])).stdout.trim();
}

/*** Push one exact commit to the selected initial branch without force semantics. */
export async function pushInitialGitBranchAsync(
  projectPath: string,
  branch: string,
  commitSha: string,
): Promise<void> {
  await runGitAsync(projectPath, ['push', 'origin', `${commitSha}:refs/heads/${branch}`]);
}

/*** Fetch one branch and inspect its local relationship without changing project files. */
export async function inspectGitSynchronizationAsync(
  projectPath: string,
  branch: string,
): Promise<GitRepositorySynchronizationState> {
  await runGitAsync(projectPath, [
    'fetch',
    '--no-tags',
    'origin',
    `refs/heads/${branch}:refs/remotes/origin/${branch}`,
  ]);
  const [localBranch, localCommitSha, remoteCommitSha, hasStagedChanges, worktreeClean] =
    await Promise.all([
      readLocalBranchAsync(projectPath),
      readHeadAsync(projectPath),
      readRemoteBranchAsync(projectPath, branch),
      hasStagedChangesAsync(projectPath),
      isWorktreeCleanAsync(projectPath),
    ]);
  if (localCommitSha === undefined || remoteCommitSha === undefined) {
    return { localBranch, localCommitSha, remoteCommitSha, hasStagedChanges, worktreeClean };
  }
  const mergeBaseCommitSha = await readMergeBaseAsync(projectPath, localCommitSha, remoteCommitSha);
  return {
    localBranch,
    localCommitSha,
    remoteCommitSha,
    mergeBaseCommitSha,
    relation: await readGitRelationAsync(projectPath, localCommitSha, remoteCommitSha),
    hasStagedChanges,
    worktreeClean,
  };
}

/*** Stage only reviewed regular files and create one native checkpoint commit. */
export async function createGitCheckpointAsync(
  projectPath: string,
  message: string,
  paths: readonly string[],
): Promise<string> {
  const fileStats = await Promise.all(paths.map((path) => lstat(resolve(projectPath, path))));
  if (fileStats.some((entry) => !entry.isFile())) {
    throw new Error('Checkpoint paths must each identify a regular file.');
  }
  await runGitAsync(projectPath, ['add', '--', ...paths.map((path) => `:(literal)${path}`)]);
  const stagedPaths = await readGitPathsAsync(projectPath, [
    'diff',
    '--cached',
    '--name-only',
    '-z',
  ]);
  if (!samePaths(stagedPaths, paths)) {
    throw new Error('Staged files do not match the authorized checkpoint paths.');
  }
  await runGitAsync(projectPath, ['commit', '-m', message]);
  return (await runGitAsync(projectPath, ['rev-parse', 'HEAD'])).stdout.trim();
}

/*** Push one exact checkpoint ref without force semantics or protection bypasses. */
export async function pushGitCheckpointAsync(
  projectPath: string,
  branch: string,
  commitSha: string,
): Promise<void> {
  await runGitAsync(projectPath, ['push', 'origin', `${commitSha}:refs/heads/${branch}`]);
}

/*** Fast-forward only to the caller-approved immutable commit after validating synchronization state. */
export async function fastForwardGitBranchAsync(
  projectPath: string,
  _branch: string,
  commitSha: string,
): Promise<string> {
  await runGitAsync(projectPath, ['merge', '--ff-only', commitSha]);
  return (await runGitAsync(projectPath, ['rev-parse', 'HEAD'])).stdout.trim();
}

/*** Reconcile only requested repository metadata and preserve every other GitHub setting. */
export async function reconcileGitHubRepositoryMetadataAsync(
  runner: GhRunner,
  target: GitHubRepositoryTarget,
  desired: {
    readonly description?: string;
    readonly homepage?: string;
    readonly settings?: {
      readonly hasIssues?: boolean;
      readonly hasProjects?: boolean;
      readonly hasWiki?: boolean;
    };
    readonly topics?: readonly string[];
  },
): Promise<void> {
  const prefix = `repos/${target.owner}/${target.name}`;
  const { settings } = desired;
  const metadata = {
    ...(desired.description === undefined ? {} : { description: desired.description }),
    ...(desired.homepage === undefined ? {} : { homepage: desired.homepage }),
    ...(settings?.hasIssues === undefined ? {} : { has_issues: settings.hasIssues }),
    ...(settings?.hasProjects === undefined ? {} : { has_projects: settings.hasProjects }),
    ...(settings?.hasWiki === undefined ? {} : { has_wiki: settings.hasWiki }),
  };
  if (Object.keys(metadata).length > 0) {
    await runner.runAsync(
      ['api', prefix, '--method', 'PATCH', '--input', '-'],
      JSON.stringify(metadata),
    );
  }
  if (desired.topics !== undefined) {
    await runner.runAsync(
      ['api', `${prefix}/topics`, '--method', 'PUT', '--input', '-'],
      JSON.stringify({ names: [...desired.topics] }),
    );
  }
}

/*** Run one local Git command without shell interpolation. */
function runGitAsync(projectPath: string, args: readonly string[]): Promise<GhResult> {
  return runProcessAsync('git', ['-C', projectPath, ...args]);
}

/*** Check that Git can resolve the configured author identity without revealing its values. */
async function hasGitIdentityAsync(projectPath: string): Promise<boolean> {
  try {
    await runGitAsync(projectPath, ['var', 'GIT_AUTHOR_IDENT']);
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Author identity unknown')) return false;
    throw error;
  }
}

/*** Read a missing HEAD as initial state while preserving all unrelated Git failures. */
async function readHeadAsync(projectPath: string): Promise<string | undefined> {
  try {
    return (await runGitAsync(projectPath, ['rev-parse', '--verify', 'HEAD'])).stdout.trim();
  } catch (error) {
    if (error instanceof Error && error.message.includes('Needed a single revision'))
      return undefined;
    throw error;
  }
}

/*** Read the current symbolic branch without treating a detached HEAD as a branch selection. */
async function readLocalBranchAsync(projectPath: string): Promise<string | undefined> {
  try {
    return (
      await runGitAsync(projectPath, ['symbolic-ref', '--quiet', '--short', 'HEAD'])
    ).stdout.trim();
  } catch (error) {
    if (error instanceof Error && error.message.includes('command failed (1)')) return undefined;
    throw error;
  }
}

/*** Read a fetched remote-tracking branch while preserving a missing remote branch as absent state. */
async function readRemoteBranchAsync(
  projectPath: string,
  branch: string,
): Promise<string | undefined> {
  try {
    return (
      await runGitAsync(projectPath, ['rev-parse', '--verify', `refs/remotes/origin/${branch}`])
    ).stdout.trim();
  } catch (error) {
    if (error instanceof Error && error.message.includes('Needed a single revision'))
      return undefined;
    throw error;
  }
}

/*** Determine whether the index contains caller-unapproved state before a checkpoint. */
async function hasStagedChangesAsync(projectPath: string): Promise<boolean> {
  try {
    await runGitAsync(projectPath, ['diff', '--cached', '--quiet']);
    return false;
  } catch (error) {
    if (error instanceof Error && error.message.includes('command failed (1)')) return true;
    throw error;
  }
}

/*** Treat tracked and untracked project changes as unsafe for a controlled pull. */
async function isWorktreeCleanAsync(projectPath: string): Promise<boolean> {
  return (await runGitAsync(projectPath, ['status', '--porcelain=v1', '-z'])).stdout.length === 0;
}

/*** Resolve the shared revision used to prove that a caller's expected base still applies. */
async function readMergeBaseAsync(
  projectPath: string,
  localCommitSha: string,
  remoteCommitSha: string,
): Promise<string> {
  return (
    await runGitAsync(projectPath, ['merge-base', localCommitSha, remoteCommitSha])
  ).stdout.trim();
}

/*** Classify history without attempting a merge or exposing a conflict-resolution side effect. */
async function readGitRelationAsync(
  projectPath: string,
  localCommitSha: string,
  remoteCommitSha: string,
): Promise<'ahead' | 'behind' | 'diverged' | 'equal'> {
  if (localCommitSha === remoteCommitSha) return 'equal';
  if (await isAncestorAsync(projectPath, remoteCommitSha, localCommitSha)) return 'ahead';
  if (await isAncestorAsync(projectPath, localCommitSha, remoteCommitSha)) return 'behind';
  return 'diverged';
}

/*** Ask Git's ancestry relation without conflating a negative answer with a process failure. */
async function isAncestorAsync(
  projectPath: string,
  ancestor: string,
  descendant: string,
): Promise<boolean> {
  try {
    await runGitAsync(projectPath, ['merge-base', '--is-ancestor', ancestor, descendant]);
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('command failed (1)')) return false;
    throw error;
  }
}

/*** Verify that every authorized worktree file still has the content committed at HEAD. */
async function matchesHeadAuthorizedFilesAsync(
  projectPath: string,
  authorizedPaths: readonly string[],
): Promise<boolean> {
  try {
    await runGitAsync(projectPath, [
      'diff',
      '--quiet',
      'HEAD',
      '--',
      ...authorizedPaths.map((path) => `:(literal)${path}`),
    ]);
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('command failed (1)')) return false;
    throw error;
  }
}

/*** Read a null-delimited Git path list exactly as Git reports it. */
async function readGitPathsAsync(
  projectPath: string,
  args: readonly string[],
): Promise<readonly string[]> {
  return (await runGitAsync(projectPath, args)).stdout
    .split('\0')
    .filter((path) => path.length > 0);
}

/*** Count local commits only after a HEAD is known to exist. */
async function readHistoryCommitCountAsync(projectPath: string): Promise<number> {
  const count = Number(
    (await runGitAsync(projectPath, ['rev-list', '--count', 'HEAD'])).stdout.trim(),
  );
  if (!Number.isSafeInteger(count) || count < 1)
    throw new Error('Git returned an invalid history count.');
  return count;
}

/*** Read every remote branch SHA before publication so no history can be overwritten. */
async function readRemoteBranchesAsync(
  projectPath: string,
): Promise<Readonly<Record<string, string>>> {
  const output = (await runGitAsync(projectPath, ['ls-remote', '--heads', 'origin'])).stdout;
  const entries = output
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line) => line.split('\t'));
  if (entries.some(([sha, ref]) => !sha || !ref?.startsWith('refs/heads/'))) {
    throw new Error('Git returned an invalid remote branch reference.');
  }
  return Object.fromEntries(
    entries.map(([sha, ref]) => [ref?.slice('refs/heads/'.length) ?? '', sha ?? '']),
  );
}

/*** Compare Git path sets while preserving the caller's explicit authorization semantics. */
function samePaths(actual: readonly string[], expected: readonly string[]): boolean {
  return actual.length === expected.length && actual.every((path) => expected.includes(path));
}
/*** Resolve the exact Git root and reject inspection failures that are not an absent repository. */
async function readGitRootAsync(
  projectPath: string,
  gitRunner: GitRunner,
): Promise<string | undefined> {
  try {
    const result = await gitRunner(projectPath, ['rev-parse', '--show-toplevel']);
    return resolve(result.stdout.trim());
  } catch (error) {
    if (error instanceof Error && error.message.includes('not a git repository')) return undefined;
    throw error;
  }
}
/*** Read an optional origin endpoint while preserving unexpected Git inspection failures. */
async function readOptionalGitValuesAsync(
  projectPath: string,
  gitRunner: GitRunner,
  args: readonly string[],
): Promise<readonly string[]> {
  try {
    return (await gitRunner(projectPath, args)).stdout
      .split('\n')
      .map((value) => value.trim())
      .filter((value) => value.length > 0);
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes('No such remote')) throw error;
    return [];
  }
}

/*** Execute a local process with no shell and no interactive input. */
function runProcessAsync(command: string, args: readonly string[]): Promise<GhResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.once('error', reject);
    child.once('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(
          new Error(`${command} command failed (${code ?? 'unknown'}): ${sanitizeGhError(stderr)}`),
        );
      }
    });
  });
}
