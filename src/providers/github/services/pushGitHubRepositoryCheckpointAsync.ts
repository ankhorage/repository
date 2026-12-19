import { resolve } from 'node:path';

import { createGhCliRepositoryGateway } from '../adapters/createGhCliRepositoryGateway.js';
import type { GitHubRepositoryPushOptions } from '../definitions/GitHubRepositoryPushOptions.js';
import type { GitHubRepositoryPushResult } from '../definitions/GitHubRepositoryPushResult.js';
import type { GitHubRepositorySynchronizationGateway } from '../ports/GitHubRepositoryGateway.js';

/*** Push one reviewed checkpoint only when the known remote base remains unchanged. */
export async function pushGitHubRepositoryCheckpointAsync(
  options: GitHubRepositoryPushOptions,
  dependencies: { readonly gateway?: GitHubRepositorySynchronizationGateway } = {},
): Promise<GitHubRepositoryPushResult> {
  assertPushOptions(options);
  const projectPath = resolve(options.projectPath ?? process.cwd());
  const gateway = dependencies.gateway ?? createGhCliRepositoryGateway();
  const before = await gateway.inspectGitSynchronizationAsync(projectPath, options.branch);
  assertPushState(before, options);
  await gateway.pushGitCheckpointAsync(projectPath, options.branch, options.expectedLocalCommitSha);
  const after = await gateway.inspectGitSynchronizationAsync(projectPath, options.branch);
  if (after.remoteCommitSha !== options.expectedLocalCommitSha) {
    throw new Error('Remote branch does not match the pushed checkpoint.');
  }
  return { branch: options.branch, commitSha: options.expectedLocalCommitSha };
}

/*** Validate exact revisions before fetching or attempting a protected remote update. */
function assertPushOptions(options: GitHubRepositoryPushOptions): void {
  if (!isGitBranch(options.branch)) throw new Error('GitHub branch is invalid.');
  if (
    !isGitCommitSha(options.expectedLocalCommitSha) ||
    !isGitCommitSha(options.expectedRemoteCommitSha)
  ) {
    throw new Error('Expected Git commit SHA is invalid.');
  }
}

/*** Reject remote movement, local edits, divergence, and detached branches before native push. */
function assertPushState(
  state: Awaited<
    ReturnType<GitHubRepositorySynchronizationGateway['inspectGitSynchronizationAsync']>
  >,
  options: GitHubRepositoryPushOptions,
): void {
  if (state.localBranch !== options.branch)
    throw new Error('Local branch does not match the push branch.');
  if (state.localCommitSha !== options.expectedLocalCommitSha) {
    throw new Error('Local revision no longer matches the expected checkpoint.');
  }
  if (state.remoteCommitSha !== options.expectedRemoteCommitSha) {
    throw new Error('Remote revision no longer matches the expected push base.');
  }
  if (state.mergeBaseCommitSha !== options.expectedRemoteCommitSha || state.relation !== 'ahead') {
    throw new Error('Local checkpoint is not a fast-forward of the expected remote base.');
  }
  if (!state.worktreeClean || state.hasStagedChanges) {
    throw new Error('Uncommitted files prevent checkpoint push.');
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
