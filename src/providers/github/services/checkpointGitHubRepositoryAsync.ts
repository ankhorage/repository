import { resolve } from 'node:path';

import { createGhCliRepositoryGateway } from '../adapters/createGhCliRepositoryGateway.js';
import type { GitHubRepositoryCheckpointOptions } from '../definitions/GitHubRepositoryCheckpointOptions.js';
import type { GitHubRepositoryCheckpointResult } from '../definitions/GitHubRepositoryCheckpointResult.js';
import type { GitHubRepositorySynchronizationGateway } from '../ports/GitHubRepositoryGateway.js';

/*** Create one explicit local checkpoint only from the caller's exact reviewed base revision. */
export async function checkpointGitHubRepositoryAsync(
  options: GitHubRepositoryCheckpointOptions,
  dependencies: { readonly gateway?: GitHubRepositorySynchronizationGateway } = {},
): Promise<GitHubRepositoryCheckpointResult> {
  assertCheckpointOptions(options);
  const projectPath = resolve(options.projectPath ?? process.cwd());
  const gateway = dependencies.gateway ?? createGhCliRepositoryGateway();
  const state = await gateway.inspectGitSynchronizationAsync(projectPath, options.branch);
  assertCheckpointState(state, options);
  const commitSha = await gateway.createGitCheckpointAsync(
    projectPath,
    options.commitMessage,
    options.paths,
  );
  return { branch: options.branch, baseCommitSha: options.expectedBaseCommitSha, commitSha };
}

/*** Reject malformed checkpoint authorization before inspecting or changing native Git state. */
function assertCheckpointOptions(options: GitHubRepositoryCheckpointOptions): void {
  if (!isGitBranch(options.branch)) throw new Error('GitHub branch is invalid.');
  if (!isGitCommitSha(options.expectedBaseCommitSha))
    throw new Error('Expected base commit SHA is invalid.');
  if (!isConventionalCommit(options.commitMessage)) {
    throw new Error('Checkpoint commit message must be a one-line Conventional Commit.');
  }
  if (options.paths.length === 0 || new Set(options.paths).size !== options.paths.length) {
    throw new Error('Checkpoint paths must be a non-empty unique list.');
  }
  if (options.paths.some((path) => !isAuthorizedProjectPath(path))) {
    throw new Error('Checkpoint paths must be safe reviewed project-relative files.');
  }
}

/*** Require a clean, attached local branch at the exact revision the caller reviewed. */
function assertCheckpointState(
  state: Awaited<
    ReturnType<GitHubRepositorySynchronizationGateway['inspectGitSynchronizationAsync']>
  >,
  options: GitHubRepositoryCheckpointOptions,
): void {
  if (state.localBranch !== options.branch)
    throw new Error('Local branch does not match the checkpoint branch.');
  if (state.localCommitSha !== options.expectedBaseCommitSha) {
    throw new Error('Local revision no longer matches the expected checkpoint base.');
  }
  if (state.hasStagedChanges) throw new Error('Existing staged files prevent checkpoint creation.');
}

/*** Accept only a one-line Conventional Commit that a reviewer can attribute to the checkpoint. */
function isConventionalCommit(message: string): boolean {
  return /^(?:build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)(?:\([^\r\n)]+\))?!?: [^\r\n]+\S$/u.test(
    message,
  );
}

/*** Reject branch syntax that could select a different remote ref. */
function isGitBranch(branch: string): boolean {
  return /^(?![./-])(?!.*(?:\.\.|\/\/|[@{]))[A-Za-z0-9][A-Za-z0-9._/-]*[^./]$/u.test(branch);
}

/*** Accept complete Git object identifiers without allowing a ref name in an expected revision slot. */
function isGitCommitSha(value: string): boolean {
  return /^[0-9a-f]{40,64}$/u.test(value);
}

/*** Keep secret-shaped, Git-internal, dependency, and runtime paths outside public checkpoints. */
function isAuthorizedProjectPath(path: string): boolean {
  const parts = path.split('/');
  return (
    !path.startsWith('/') &&
    !path.startsWith(':') &&
    !parts.some((part) => part.length === 0 || part === '..' || part === '.git') &&
    !parts.some((part) => part === 'node_modules' || part === '.next' || part === '.ankhorage') &&
    !parts.some((part) => /^\.env(?:\.|$)/u.test(part)) &&
    !/\.(?:key|pem|p12)$/iu.test(path)
  );
}
