import { resolve } from 'node:path';

import { createGhCliRepositoryGateway } from '../adapters/createGhCliRepositoryGateway.js';
import type { GitHubRepositoryPullOptions } from '../definitions/GitHubRepositoryPullOptions.js';
import type { GitHubRepositoryPullResult } from '../definitions/GitHubRepositoryPullResult.js';
import type { GitHubRepositorySynchronizationGateway } from '../ports/GitHubRepositoryGateway.js';

/*** Fast-forward a clean branch only to the reviewed inbound commit sharing the expected base. */
export async function pullGitHubRepositoryAsync(
  options: GitHubRepositoryPullOptions,
  dependencies: { readonly gateway?: GitHubRepositorySynchronizationGateway } = {},
): Promise<GitHubRepositoryPullResult> {
  assertPullOptions(options);
  const projectPath = resolve(options.projectPath ?? process.cwd());
  const gateway = dependencies.gateway ?? createGhCliRepositoryGateway();
  const before = await gateway.inspectGitSynchronizationAsync(projectPath, options.branch);
  assertPullState(before, options);
  if (before.relation === 'equal') {
    return {
      branch: options.branch,
      status: 'up-to-date',
      commitSha: options.expectedLocalCommitSha,
    };
  }
  const commitSha = await gateway.fastForwardGitBranchAsync(
    projectPath,
    options.branch,
    options.expectedRemoteCommitSha,
  );
  const after = await gateway.inspectGitSynchronizationAsync(projectPath, options.branch);
  if (
    commitSha !== options.expectedRemoteCommitSha ||
    after.localCommitSha !== options.expectedRemoteCommitSha ||
    after.remoteCommitSha !== options.expectedRemoteCommitSha ||
    after.relation !== 'equal'
  ) {
    throw new Error('Remote branch changed during controlled pull.');
  }
  return { branch: options.branch, status: 'fast-forwarded', commitSha };
}

/*** Validate known local, shared-base, and reviewed inbound revisions before inspecting history. */
function assertPullOptions(options: GitHubRepositoryPullOptions): void {
  if (!isGitBranch(options.branch)) throw new Error('GitHub branch is invalid.');
  if (
    !isGitCommitSha(options.expectedLocalCommitSha) ||
    !isGitCommitSha(options.expectedSharedBaseCommitSha) ||
    !isGitCommitSha(options.expectedRemoteCommitSha)
  ) {
    throw new Error('Expected Git commit SHA is invalid.');
  }
}

/*** Refuse dirty, detached, divergent, locally-ahead, or stale-base pull attempts before mutation. */
function assertPullState(
  state: Awaited<
    ReturnType<GitHubRepositorySynchronizationGateway['inspectGitSynchronizationAsync']>
  >,
  options: GitHubRepositoryPullOptions,
): void {
  if (state.localBranch !== options.branch)
    throw new Error('Local branch does not match the pull branch.');
  if (state.localCommitSha !== options.expectedLocalCommitSha) {
    throw new Error('Local revision no longer matches the expected pull base.');
  }
  if (state.remoteCommitSha !== options.expectedRemoteCommitSha) {
    throw new Error('Inbound remote revision no longer matches the reviewed commit.');
  }
  if (state.mergeBaseCommitSha !== options.expectedSharedBaseCommitSha) {
    throw new Error('Remote history no longer shares the expected pull base.');
  }
  if (!state.worktreeClean || state.hasStagedChanges) {
    throw new Error('Uncommitted files prevent controlled pull.');
  }
  if (state.relation === 'diverged') {
    throw new Error(
      'Remote history diverged from the local branch; resolve conflicts before pull.',
    );
  }
  if (state.relation === 'ahead') {
    throw new Error(
      'Local branch is ahead of the remote branch; push or resolve divergence before pull.',
    );
  }
  if (state.relation === undefined) {
    throw new Error('Remote branch is unavailable for controlled pull.');
  }
}

/*** Reject branch syntax that could select a different remote ref. */
function isGitBranch(branch: string): boolean {
  return /^(?![./-])(?!.*(?:\.\.|\/\/|[@{]))[A-Za-z0-9][A-Za-z0-9._/-]*[^./]$/u.test(branch);
}

/*** Accept complete Git object identifiers without allowing a ref name in an expected revision slot. */
function isGitCommitSha(value: string): boolean {
  return /^[0-9a-f]{40,64}$/u.test(value);
}
