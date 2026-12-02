import { resolve } from 'node:path';

import { createGhCliRepositoryGateway } from '../adapters/createGhCliRepositoryGateway.js';
import type { GitHubRepositoryReconciliationOptions } from '../definitions/GitHubRepositoryReconciliationOptions.js';
import type { GitHubRepositoryReconciliationResult } from '../definitions/GitHubRepositoryReconciliationResult.js';
import type {
  GitHubRemoteRepository,
  GitHubRepositoryReconciliationGateway,
  GitHubRepositoryTarget,
} from '../ports/GitHubRepositoryGateway.js';

/*** Create or adopt a GitHub repository and reconcile only explicitly requested local and remote state. */
export async function reconcileGitHubRepositoryAsync(
  options: GitHubRepositoryReconciliationOptions,
  dependencies: { readonly gateway?: GitHubRepositoryReconciliationGateway } = {},
): Promise<GitHubRepositoryReconciliationResult> {
  const gateway = dependencies.gateway ?? createGhCliRepositoryGateway();
  const projectPath = resolve(options.projectPath ?? process.cwd());
  const target = createTarget(options);
  await gateway.assertAvailableAsync();
  await gateway.assertAuthenticatedAsync();
  const [local, remote] = await Promise.all([
    gateway.inspectLocalRepositoryAsync(projectPath),
    gateway.inspectRepositoryAsync(target),
  ]);
  assertLocalRepositoryRoot(local.root, projectPath);
  assertNoConflictingOrigin(local.fetchOriginUrls, target.url, 'fetch');
  assertNoConflictingOrigin(local.pushOriginUrls, target.url, 'push');
  assertRemoteIdentity(remote, target);
  if (options.visibility !== undefined)
    assertRemoteVisibility(remote.visibility, options.visibility);

  const initializedLocalGit = await initializeLocalRepositoryAsync(
    gateway,
    projectPath,
    local.exists,
  );
  const created = await createRemoteRepositoryAsync(gateway, target, remote.exists);
  if (local.fetchOriginUrls.length === 0) await gateway.setOriginAsync(projectPath, target.url);
  const desiredMetadata = selectDesiredMetadata(options, remote);
  if (Object.keys(desiredMetadata).length > 0) {
    await gateway.reconcileRepositoryMetadataAsync(target, desiredMetadata);
  }
  return {
    status: created ? 'created' : local.fetchOriginUrls.length === 0 ? 'adopted' : 'reconciled',
    repository: {
      owner: target.owner,
      name: target.name,
      url: target.url,
      defaultBranch: remote.defaultBranch ?? target.defaultBranch,
    },
    initializedLocalGit,
  };
}

/*** Validate a GitHub target before any local or remote mutation. */
function createTarget(options: GitHubRepositoryReconciliationOptions): GitHubRepositoryTarget {
  if (!isGitHubOwner(options.owner)) throw new Error('GitHub owner is invalid.');
  if (!isGitHubName(options.name)) throw new Error('GitHub repository name is invalid.');
  return {
    owner: options.owner,
    name: options.name,
    visibility: options.visibility ?? 'private',
    url: `https://github.com/${options.owner}/${options.name}`,
    defaultBranch: 'main',
  };
}

/*** Reject an existing origin that names a different GitHub repository. */
function assertLocalRepositoryRoot(root: string | undefined, projectPath: string): void {
  if (root === undefined || root === projectPath) return;
  throw new Error('Target directory is inside another Git repository.');
}

/*** Reject fetch or push origins that name a different GitHub repository. */
function assertNoConflictingOrigin(
  originUrls: readonly string[],
  expectedUrl: string,
  kind: string,
): void {
  if (originUrls.every((originUrl) => normalizeGitHubUrl(originUrl) === expectedUrl)) return;
  throw new Error(`Local ${kind} origin does not match the requested GitHub repository.`);
}

/*** Reject renamed or transferred GitHub repositories returned for a different identity. */
function assertRemoteIdentity(
  remote: GitHubRemoteRepository,
  target: GitHubRepositoryTarget,
): void {
  if (
    !remote.exists ||
    (remote.owner === target.owner && remote.name === target.name && remote.url === target.url)
  )
    return;
  throw new Error('GitHub returned a repository with a different identity.');
}

/*** Preserve an existing remote visibility rather than changing it during adoption. */
function assertRemoteVisibility(
  actual: GitHubRepositoryTarget['visibility'] | undefined,
  expected: GitHubRepositoryTarget['visibility'],
): void {
  if (actual === undefined || actual === expected) return;
  throw new Error('The existing GitHub repository has different visibility.');
}

/*** Initialize only an absent local repository. */
async function initializeLocalRepositoryAsync(
  gateway: GitHubRepositoryReconciliationGateway,
  projectPath: string,
  exists: boolean,
): Promise<boolean> {
  if (exists) return false;
  await gateway.initializeLocalRepositoryAsync(projectPath);
  return true;
}

/*** Create only a missing GitHub repository; existing remote history is never touched. */
async function createRemoteRepositoryAsync(
  gateway: GitHubRepositoryReconciliationGateway,
  target: GitHubRepositoryTarget,
  exists: boolean,
): Promise<boolean> {
  if (exists) return false;
  await gateway.createRepositoryAsync(target);
  return true;
}

/*** Forward only caller-supplied metadata so unrelated GitHub settings remain untouched. */
function selectDesiredMetadata(
  options: GitHubRepositoryReconciliationOptions,
  remote: GitHubRemoteRepository,
): Parameters<GitHubRepositoryReconciliationGateway['reconcileRepositoryMetadataAsync']>[1] {
  const settings =
    options.settings === undefined ? undefined : changedSettings(options.settings, remote);
  return {
    ...(options.description === undefined || options.description === remote.description
      ? {}
      : { description: options.description }),
    ...(options.homepage === undefined || options.homepage === remote.homepage
      ? {}
      : { homepage: options.homepage }),
    ...(options.topics === undefined || sameTopics(options.topics, remote.topics)
      ? {}
      : { topics: options.topics }),
    ...(settings === undefined ? {} : { settings }),
  };
}

/*** Preserve already-current settings so reconciliation has no remote mutation on a repeat run. */
function changedSettings(
  requested: NonNullable<GitHubRepositoryReconciliationOptions['settings']>,
  remote: GitHubRemoteRepository,
): NonNullable<GitHubRepositoryReconciliationOptions['settings']> | undefined {
  const settings = {
    ...(requested.hasIssues === undefined || requested.hasIssues === remote.settings?.hasIssues
      ? {}
      : { hasIssues: requested.hasIssues }),
    ...(requested.hasProjects === undefined ||
    requested.hasProjects === remote.settings?.hasProjects
      ? {}
      : { hasProjects: requested.hasProjects }),
    ...(requested.hasWiki === undefined || requested.hasWiki === remote.settings?.hasWiki
      ? {}
      : { hasWiki: requested.hasWiki }),
  };
  return Object.keys(settings).length === 0 ? undefined : settings;
}

/*** Compare topic collections by canonical set membership instead of provider response order. */
function sameTopics(requested: readonly string[], actual: readonly string[] | undefined): boolean {
  return actual?.length === requested.length && requested.every((topic) => actual.includes(topic));
}

/*** Normalize supported GitHub HTTPS and SSH origin forms before comparing identities. */
function normalizeGitHubUrl(value: string): string | undefined {
  const match =
    /^(?:https:\/\/github\.com\/|git@github\.com:)([^/]+)\/([^/]+?)(?:\.git)?\/?$/u.exec(value);
  return match === null ? undefined : `https://github.com/${match[1]}/${match[2]}`;
}

/*** Accept GitHub's documented owner token shape. */
function isGitHubOwner(value: string): boolean {
  return /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,98}[A-Za-z0-9])?$/u.test(value);
}

/*** Accept GitHub's documented repository token shape. */
function isGitHubName(value: string): boolean {
  return /^[A-Za-z0-9._-]{1,100}$/u.test(value) && value !== '.' && value !== '..';
}
