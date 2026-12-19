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

const unexpectedSnapshotMethods = {
  initializeBootstrapAsync: () => Promise.reject(new Error('Unexpected snapshot bootstrap.')),
  publishSnapshotAsync: () => Promise.reject(new Error('Unexpected snapshot publish.')),
  verifyPublishedSnapshotAsync: () => Promise.reject(new Error('Unexpected snapshot verify.')),
  setDefaultBranchAsync: () => Promise.reject(new Error('Unexpected default branch mutation.')),
  deleteBootstrapAsync: () => Promise.reject(new Error('Unexpected bootstrap cleanup.')),
  inspectInitialGitPublicationAsync: () =>
    Promise.reject(new Error('Unexpected initial Git publication inspection.')),
  createInitialGitCommitAsync: () => Promise.reject(new Error('Unexpected initial Git commit.')),
  pushInitialGitBranchAsync: () => Promise.reject(new Error('Unexpected initial Git push.')),
};

interface TestRemote {
  readonly exists: boolean;
  readonly defaultBranch?: string;
  readonly description?: string;
  readonly homepage?: string;
  readonly name?: string;
  readonly owner?: string;
  readonly settings?: { readonly hasIssues?: boolean };
  readonly topics?: readonly string[];
  readonly url?: string;
  readonly visibility?: 'private' | 'public';
}

interface TestLocal {
  readonly exists: boolean;
  readonly fetchOriginUrls?: readonly string[];
  readonly pushOriginUrls?: readonly string[];
  readonly root?: string;
}

test('initializes local Git, creates a missing remote, and reconciles explicit metadata', async () => {
  const calls: string[] = [];

  const result = await reconcileGitHubRepositoryAsync(options, {
    gateway: createGateway(calls, { exists: false }),
  });

  expect(result).toEqual({
    status: 'created',
    repository: {
      defaultBranch: 'main',
      name: 'demo',
      owner: 'ankhorage',
      url: 'https://github.com/ankhorage/demo',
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
      {
        exists: true,
        root: '/workspace/demo',
        fetchOriginUrls: ['git@github.com:ankhorage/demo.git'],
      },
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
      {
        exists: true,
        root: '/workspace/demo',
        fetchOriginUrls: ['https://github.com/ankhorage/demo'],
      },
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
        {
          exists: true,
          root: '/workspace/demo',
          fetchOriginUrls: ['https://github.com/ankhorage/other.git'],
        },
      ),
    });
  } catch (error) {
    failure = error;
  }
  expect(failure).toHaveProperty(
    'message',
    'Local fetch origin does not match the requested GitHub repository.',
  );
  expect(calls).toEqual([]);
});

test('rejects every fetch and push origin URL before mutation', async () => {
  const calls: string[] = [];
  await expectFailureAsync(
    reconcileGitHubRepositoryAsync(options, {
      gateway: createGateway(
        calls,
        { exists: true },
        {
          exists: true,
          root: '/workspace/demo',
          fetchOriginUrls: [
            'https://github.com/ankhorage/demo.git',
            'https://github.com/ankhorage/other.git',
          ],
          pushOriginUrls: ['git@github.com:ankhorage/demo.git'],
        },
      ),
    }),
    'Local fetch origin does not match the requested GitHub repository.',
  );
  await expectFailureAsync(
    reconcileGitHubRepositoryAsync(options, {
      gateway: createGateway(
        calls,
        { exists: true },
        {
          exists: true,
          root: '/workspace/demo',
          fetchOriginUrls: ['https://github.com/ankhorage/demo.git'],
          pushOriginUrls: [
            'git@github.com:ankhorage/demo.git',
            'git@github.com:ankhorage/other.git',
          ],
        },
      ),
    }),
    'Local push origin does not match the requested GitHub repository.',
  );
  expect(calls).toEqual([]);
});

test('rejects renamed or transferred GitHub identities before mutation', async () => {
  const calls: string[] = [];
  await expectFailureAsync(
    reconcileGitHubRepositoryAsync(options, {
      gateway: createGateway(
        calls,
        {
          exists: true,
          owner: 'transferred-owner',
          name: 'renamed-demo',
          url: 'https://github.com/transferred-owner/renamed-demo',
        },
        {
          exists: true,
          root: '/workspace/demo',
          fetchOriginUrls: ['https://github.com/ankhorage/demo.git'],
        },
      ),
    }),
    'GitHub returned a repository with a different identity.',
  );
  expect(calls).toEqual([]);
});

test('rejects parent repository and conflicting push remotes before mutation', async () => {
  const calls: string[] = [];
  await expectFailureAsync(
    reconcileGitHubRepositoryAsync(options, {
      gateway: createGateway(calls, { exists: true }, { exists: true, root: '/workspace' }),
    }),
    'Target directory is inside another Git repository.',
  );
  await expectFailureAsync(
    reconcileGitHubRepositoryAsync(options, {
      gateway: createGateway(
        calls,
        { exists: true },
        {
          exists: true,
          root: '/workspace/demo',
          pushOriginUrls: ['https://github.com/ankhorage/other.git'],
        },
      ),
    }),
    'Local push origin does not match the requested GitHub repository.',
  );
  expect(calls).toEqual([]);
});

test('preserves omitted existing visibility and returns the provider default branch', async () => {
  const result = await reconcileGitHubRepositoryAsync(
    { ...options, visibility: undefined },
    {
      gateway: createGateway(
        [],
        { exists: true, visibility: 'public', defaultBranch: 'trunk' },
        {
          exists: true,
          root: '/workspace/demo',
          fetchOriginUrls: ['https://github.com/ankhorage/demo'],
        },
      ),
    },
  );
  expect(result.repository.defaultBranch).toBe('trunk');
});

/*** Assert one rejected operation without leaving the test runner to infer promise support. */
async function expectFailureAsync(operation: Promise<unknown>, message: string): Promise<void> {
  try {
    await operation;
  } catch (error) {
    expect(error).toHaveProperty('message', message);
    return;
  }
  throw new Error(`Expected failure: ${message}`);
}

/*** Create a deterministic provider gateway fixture that records only mutation boundaries. */
function createGateway(
  calls: string[],
  remote: TestRemote,
  local: TestLocal = { exists: false },
): GitHubRepositoryReconciliationGateway {
  return {
    assertAvailableAsync: () => Promise.resolve(),
    assertAuthenticatedAsync: () => Promise.resolve(),
    getAuthenticatedOwnerAsync: () => Promise.resolve('ankhorage'),
    inspectRepositoryAsync: (target) =>
      Promise.resolve({
        ...remote,
        owner: remote.owner ?? target.owner,
        name: remote.name ?? target.name,
        url: remote.url ?? target.url,
      }),
    createRepositoryAsync: () => {
      calls.push('create-remote');
      return Promise.resolve();
    },
    ...unexpectedSnapshotMethods,
    inspectLocalRepositoryAsync: () =>
      Promise.resolve({
        ...local,
        fetchOriginUrls: local.fetchOriginUrls ?? [],
        pushOriginUrls: local.pushOriginUrls ?? [],
      }),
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
