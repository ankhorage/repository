import { resolve } from 'node:path';

import { createGhCliRepositoryGateway } from '../adapters/createGhCliRepositoryGateway.js';
import type { GitHubInitialGitPublicationOptions } from '../definitions/GitHubInitialGitPublicationOptions.js';
import type { GitHubInitialGitPublicationResult } from '../definitions/GitHubInitialGitPublicationResult.js';
import type {
  GitHubRepositoryReconciliationGateway,
  GitInitialPublicationState,
} from '../ports/GitHubRepositoryGateway.js';

import { reconcileGitHubRepositoryAsync } from './reconcileGitHubRepositoryAsync.js';

/*** Commit, push, and verify Devtools-authorized initial content after canonical repository reconciliation. */
export async function publishInitialGitRepositoryAsync(
  options: GitHubInitialGitPublicationOptions,
  dependencies: { readonly gateway?: GitHubRepositoryReconciliationGateway } = {},
): Promise<GitHubInitialGitPublicationResult> {
  assertPublicationOptions(options);
  const gateway = dependencies.gateway ?? createGhCliRepositoryGateway();
  const projectPath = resolve(options.projectPath ?? process.cwd());
  const reconciliation = await reconcileGitHubRepositoryAsync(
    { projectPath, owner: options.owner, name: options.name },
    { gateway },
  );
  const before = await gateway.inspectInitialGitPublicationAsync(projectPath, options.paths);
  const commitSha = await resolveInitialCommitAsync(gateway, projectPath, options, before);
  const status = await pushAndVerifyAsync(
    gateway,
    projectPath,
    options.branch,
    options.paths,
    commitSha,
    before,
  );
  return {
    status,
    repository: {
      owner: reconciliation.repository.owner,
      name: reconciliation.repository.name,
      url: reconciliation.repository.url,
    },
    branch: options.branch,
    commitSha,
  };
}

/*** Reject malformed authorization before any reconciliation or Git mutation occurs. */
function assertPublicationOptions(options: GitHubInitialGitPublicationOptions): void {
  if (!isConventionalCommit(options.commitMessage)) {
    throw new Error('Initial Git commit message must be a one-line Conventional Commit.');
  }
  if (!isGitBranch(options.branch)) throw new Error('Initial Git branch is invalid.');
  if (options.paths.length === 0 || new Set(options.paths).size !== options.paths.length) {
    throw new Error('Initial publication paths must be a non-empty unique list.');
  }
  if (options.paths.some((path) => !isProjectPath(path))) {
    throw new Error('Initial publication paths must be safe project-relative file paths.');
  }
}

/*** Create the first commit or recognize only the exact one-commit state left by a failed push. */
async function resolveInitialCommitAsync(
  gateway: GitHubRepositoryReconciliationGateway,
  projectPath: string,
  options: GitHubInitialGitPublicationOptions,
  state: GitInitialPublicationState,
): Promise<string> {
  if (state.stagedPaths.length > 0)
    throw new Error('Existing staged files prevent initial publication.');
  if (state.historyCommitCount === 0) {
    if (!state.identityConfigured) throw new Error('Git author identity is not configured.');
    if (Object.keys(state.remoteBranches).length > 0) {
      throw new Error('Remote repository already contains branch history.');
    }
    return gateway.createInitialGitCommitAsync(
      projectPath,
      options.commitMessage,
      options.branch,
      options.paths,
    );
  }
  if (
    state.historyCommitCount === 1 &&
    state.headCommitSha !== undefined &&
    state.localBranch === options.branch &&
    state.headCommitMessage === options.commitMessage &&
    samePaths(state.headCommitPaths, options.paths) &&
    state.headMatchesAuthorizedFiles
  ) {
    return state.headCommitSha;
  }
  throw new Error('Local Git history does not match a recoverable initial publication.');
}

/*** Push once without force, then require the selected remote branch to name the exact local commit. */
async function pushAndVerifyAsync(
  gateway: GitHubRepositoryReconciliationGateway,
  projectPath: string,
  branch: string,
  authorizedPaths: readonly string[],
  commitSha: string,
  before: GitInitialPublicationState,
): Promise<'published' | 'recovered'> {
  const remoteBranchSha = getRemoteBranchSha(before.remoteBranches, branch);
  if (remoteBranchSha !== undefined && remoteBranchSha !== commitSha) {
    throw new Error('Selected remote branch does not match the recoverable initial commit.');
  }
  if (
    Object.entries(before.remoteBranches).some(
      ([name, sha]) => name !== branch || sha !== commitSha,
    )
  ) {
    throw new Error('Remote repository already contains branch history.');
  }
  if (remoteBranchSha === undefined)
    await gateway.pushInitialGitBranchAsync(projectPath, branch, commitSha);
  const after = await gateway.inspectInitialGitPublicationAsync(projectPath, authorizedPaths);
  if (getRemoteBranchSha(after.remoteBranches, branch) !== commitSha) {
    throw new Error('Remote initial branch does not match the local initial commit.');
  }
  if (
    Object.entries(after.remoteBranches).some(([name, sha]) => name !== branch || sha !== commitSha)
  ) {
    throw new Error('Remote repository changed during initial publication.');
  }
  return before.historyCommitCount === 0 && remoteBranchSha === undefined
    ? 'published'
    : 'recovered';
}

/*** Accept the portable one-line Conventional Commit form required for the native initial commit. */
function isConventionalCommit(message: string): boolean {
  return /^(?:build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)(?:\([^)\r\n]+\))?!?: [^\r\n]+\S$/u.test(
    message,
  );
}

/*** Reject Git ref syntax that could select an unexpected remote ref. */
function isGitBranch(branch: string): boolean {
  return /^(?![./-])(?!.*(?:\.\.|\/\/|[@{]))[A-Za-z0-9][A-Za-z0-9._/-]*[^./]$/u.test(branch);
}

/*** Allow only plain project-relative paths so Git pathspec syntax cannot widen the staged set. */
function isProjectPath(path: string): boolean {
  return (
    !path.startsWith('/') &&
    !path.startsWith(':') &&
    !path.split('/').some((part) => part === '..' || part.length === 0) &&
    !path.startsWith('.git/')
  );
}

/*** Compare sets because Git reports its own stable ordering rather than caller argument order. */
function samePaths(actual: readonly string[], expected: readonly string[]): boolean {
  return actual.length === expected.length && actual.every((path) => expected.includes(path));
}

/*** Read one branch SHA without using caller-controlled property access. */
function getRemoteBranchSha(
  branches: Readonly<Record<string, string>>,
  branch: string,
): string | undefined {
  return Object.entries(branches).find(([name]) => name === branch)?.[1];
}
