import { lstat } from 'node:fs/promises';
import { resolve } from 'node:path';

import type {
  GitHubRepositorySynchronizationGateway,
  GitRepositorySynchronizationState,
} from '../ports/GitHubRepositoryGateway.js';

import { runGitAsync } from './runGitAsync.js';

/*** Compose the native Git adapter used only by checkpoint, push, and controlled pull operations. */
export function createGitRepositorySynchronizationGateway(): GitHubRepositorySynchronizationGateway {
  return {
    createGitCheckpointAsync,
    fastForwardGitBranchAsync,
    inspectGitSynchronizationAsync,
    pushGitCheckpointAsync,
  };
}

/*** Fetch one branch and inspect its local relationship without changing project files. */
async function inspectGitSynchronizationAsync(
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
async function createGitCheckpointAsync(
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
async function pushGitCheckpointAsync(
  projectPath: string,
  branch: string,
  commitSha: string,
): Promise<void> {
  await runGitAsync(projectPath, ['push', 'origin', `${commitSha}:refs/heads/${branch}`]);
}

/*** Fast-forward only to the caller-approved immutable commit after validating synchronization state. */
async function fastForwardGitBranchAsync(
  projectPath: string,
  _branch: string,
  commitSha: string,
): Promise<string> {
  await runGitAsync(projectPath, ['merge', '--ff-only', commitSha]);
  return (await runGitAsync(projectPath, ['rev-parse', 'HEAD'])).stdout.trim();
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

/*** Read a null-delimited Git path list exactly as Git reports it. */
async function readGitPathsAsync(
  projectPath: string,
  args: readonly string[],
): Promise<readonly string[]> {
  return (await runGitAsync(projectPath, args)).stdout
    .split('\0')
    .filter((path) => path.length > 0);
}

/*** Compare Git path sets while preserving the caller's explicit authorization semantics. */
function samePaths(actual: readonly string[], expected: readonly string[]): boolean {
  return actual.length === expected.length && actual.every((path) => expected.includes(path));
}
