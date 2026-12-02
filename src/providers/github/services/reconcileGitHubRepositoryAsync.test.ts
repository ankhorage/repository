import { expect, test } from 'bun:test';

import type { GitHubRepositoryReconciliationGateway } from '../ports/GitHubRepositoryGateway.js';
import { reconcileGitHubRepositoryAsync } from './reconcileGitHubRepositoryAsync.js';

const options = {
  projectPath: '/workspace/demo',
  owner: 'ankhorage',
  name: 'demo',
  visibility: 'private' as const,
  description: 'Demo package',
  homepage: 'https://example.test',
  topics: ['ankhorage', 'demo'],
  settings: { hasIssues: true },
};

test('initializes local Git, creates a missing remote, and reconciles explicit metadata', async () => {
  const calls: string[] = [];

  const result = await reconcileGitHubRepositoryAsync(options, {
    gateway: createGateway(calls, { exists: false }),
  });

  expect(result).toEqual({
    status: 'created',
    repository: {
      owner: 'ankhorage',
      name: 'demo',
      url: 'https://github.com/ankhorage/demo',
      defaultBranch: 'main',
    },
    initializedLocalGit: true,
  });
  expect(calls).toEqual(['initialize-local', 'create-remote', 'set-origin', 'reconcile-metadata']);
});

test('adopts a matching existing origin without rewriting remote history or visibility', async () => {
  const calls: string[] = [];

  const result = await reconcileGitHubRepositoryAsync(options, {
    gateway: createGateway(
      calls,
      { exists: true, visibility: 'private' },
      { exists: true, originUrl: 'git@github.com:ankhorage/demo.git' },
    ),
  });

  expect(result).toMatchObject({ status: 'reconciled', initializedLocalGit: false });
  expect(calls).toEqual(['reconcile-metadata']);
});

test('does not mutate a repository that already matches every requested value', async () => {
  const calls: string[] = [];

  const result = await reconcileGitHubRepositoryAsync(options, {
    gateway: createGateway(
      calls,
      {
        exists: true,
        visibility: 'private',
        description: 'Demo package',
        homepage: 'https://example.test',
        topics: ['demo', 'ankhorage'],
        settings: { hasIssues: true },
      },
      { exists: true, originUrl: 'https://github.com/ankhorage/demo' },
    ),
  });

  expect(result).toMatchObject({ status: 'reconciled', initializedLocalGit: false });
  expect(calls).toEqual([]);
});

test('rejects a conflicting local origin before any mutation', async () => {
  const calls: string[] = [];

  let failure: unknown;
  try {
    await reconcileGitHubRepositoryAsync(options, {
      gateway: createGateway(
        calls,
        { exists: true, visibility: 'private' },
        { exists: true, originUrl: 'https://github.com/ankhorage/other.git' },
      ),
    });
  } catch (error) {
    failure = error;
  }
  expect(failure).toHaveProperty(
    'message',
    'Local origin does not match the requested GitHub repository.',
  );
  expect(calls).toEqual([]);
});

/*** Create a deterministic provider gateway fixture that records only mutation boundaries. */
function createGateway(
  calls: string[],
  remote: {
    readonly exists: boolean;
    readonly visibility?: 'private' | 'public';
    readonly description?: string;
    readonly homepage?: string;
    readonly topics?: readonly string[];
    readonly settings?: { readonly hasIssues?: boolean };
  },
  local: { readonly exists: boolean; readonly originUrl?: string } = { exists: false },
): GitHubRepositoryReconciliationGateway {
  return {
    assertAvailableAsync: () => Promise.resolve(),
    assertAuthenticatedAsync: () => Promise.resolve(),
    getAuthenticatedOwnerAsync: () => Promise.resolve('ankhorage'),
    inspectRepositoryAsync: (target) =>
      Promise.resolve({
        ...remote,
        owner: target.owner,
        name: target.name,
        url: target.url,
      }),
    createRepositoryAsync: () => {
      calls.push('create-remote');
      return Promise.resolve();
    },
    initializeBootstrapAsync: () => Promise.reject(new Error('Unexpected snapshot bootstrap.')),
    publishSnapshotAsync: () => Promise.reject(new Error('Unexpected snapshot publish.')),
    verifyPublishedSnapshotAsync: () => Promise.reject(new Error('Unexpected snapshot verify.')),
    setDefaultBranchAsync: () => Promise.reject(new Error('Unexpected default branch mutation.')),
    deleteBootstrapAsync: () => Promise.reject(new Error('Unexpected bootstrap cleanup.')),
    inspectLocalRepositoryAsync: () => Promise.resolve(local),
    initializeLocalRepositoryAsync: () => {
      calls.push('initialize-local');
      return Promise.resolve();
    },
    setOriginAsync: () => {
      calls.push('set-origin');
      return Promise.resolve();
    },
    reconcileRepositoryMetadataAsync: () => {
      calls.push('reconcile-metadata');
      return Promise.resolve();
    },
  };
}
