import { expect, test } from 'bun:test';

import type {
  GitHubRepositoryReconciliationGateway,
  GitInitialPublicationState,
} from '../ports/GitHubRepositoryGateway.js';

import { publishInitialGitRepositoryAsync } from './publishInitialGitRepositoryAsync.js';

const options = {
  projectPath: '/workspace/demo',
  owner: 'ankhorage',
  name: 'demo',
  branch: 'main',
  commitMessage: 'chore: initialize repository',
  paths: ['package.json', 'src/index.ts'],
};

test('commits only Devtools-authorized files, pushes without force, and verifies the remote SHA', async () => {
  const calls: string[] = [];
  const gateway = createGateway(calls, [emptyPublicationState, publishedPublicationState]);

  const result = await publishInitialGitRepositoryAsync(options, { gateway });

  expect(result).toEqual({
    status: 'published',
    repository: { name: 'demo', owner: 'ankhorage', url: 'https://github.com/ankhorage/demo' },
    branch: 'main',
    commitSha: 'initial-commit',
  });
  expect(calls).toEqual([
    'inspect',
    'commit:package.json,src/index.ts',
    'push:main:initial-commit',
    'inspect',
  ]);
});

test('rejects existing remote history before staging or committing', async () => {
  const calls: string[] = [];
  const gateway = createGateway(calls, [
    { ...emptyPublicationState, remoteBranches: { main: 'other-commit' } },
  ]);

  await expectFailureAsync(
    publishInitialGitRepositoryAsync(options, { gateway }),
    'Remote repository already contains branch history.',
  );

  expect(calls).toEqual(['inspect']);
});

test('recovers only the exact initial commit and its verified remote branch', async () => {
  const calls: string[] = [];
  const recoveredState = {
    identityConfigured: true,
    localBranch: 'main',
    headCommitSha: 'initial-commit',
    historyCommitCount: 1,
    headCommitMessage: 'chore: initialize repository',
    headCommitPaths: ['package.json', 'src/index.ts'],
    headMatchesAuthorizedFiles: true,
    stagedPaths: [],
    remoteBranches: { main: 'initial-commit' },
  };
  const gateway = createGateway(calls, [recoveredState, recoveredState]);

  const result = await publishInitialGitRepositoryAsync(options, { gateway });

  expect(result.status).toBe('recovered');
  expect(calls).toEqual(['inspect', 'inspect']);
});

test('rejects recovery when the local branch or committed authorized content differs', async () => {
  const wrongBranch = {
    ...publishedPublicationState,
    localBranch: 'master',
  };
  const changedContent = {
    ...publishedPublicationState,
    headMatchesAuthorizedFiles: false,
  };

  await expectFailureAsync(
    publishInitialGitRepositoryAsync(options, { gateway: createGateway([], [wrongBranch]) }),
    'Local Git history does not match a recoverable initial publication.',
  );
  await expectFailureAsync(
    publishInitialGitRepositoryAsync(options, { gateway: createGateway([], [changedContent]) }),
    'Local Git history does not match a recoverable initial publication.',
  );
});

test('rejects staged files and invalid commit messages before any native publication mutation', async () => {
  const calls: string[] = [];
  const gateway = createGateway(calls, [{ ...emptyPublicationState, stagedPaths: ['.env'] }]);

  await expectFailureAsync(
    publishInitialGitRepositoryAsync(options, { gateway }),
    'Existing staged files prevent initial publication.',
  );
  await expectFailureAsync(
    publishInitialGitRepositoryAsync(
      { ...options, commitMessage: 'initialize repository' },
      { gateway },
    ),
    'Initial Git commit message must be a one-line Conventional Commit.',
  );

  expect(calls).toEqual(['inspect']);
});

const emptyPublicationState: GitInitialPublicationState = {
  identityConfigured: true,
  localBranch: 'main',
  historyCommitCount: 0,
  headCommitPaths: [],
  headMatchesAuthorizedFiles: false,
  stagedPaths: [],
  remoteBranches: {},
};

const publishedPublicationState = {
  ...emptyPublicationState,
  headCommitSha: 'initial-commit',
  historyCommitCount: 1,
  headCommitMessage: 'chore: initialize repository',
  headCommitPaths: ['package.json', 'src/index.ts'],
  headMatchesAuthorizedFiles: true,
  remoteBranches: { main: 'initial-commit' },
};

const reconciliationGateway = {
  assertAvailableAsync: () => Promise.resolve(),
  assertAuthenticatedAsync: () => Promise.resolve(),
  getAuthenticatedOwnerAsync: () => Promise.resolve('ankhorage'),
  inspectRepositoryAsync: (target: {
    readonly name: string;
    readonly owner: string;
    readonly url: string;
  }) =>
    Promise.resolve({
      exists: true,
      owner: target.owner,
      name: target.name,
      url: target.url,
      visibility: 'private' as const,
    }),
  createRepositoryAsync: () => Promise.reject(new Error('Unexpected repository creation.')),
  initializeBootstrapAsync: () => Promise.reject(new Error('Unexpected snapshot bootstrap.')),
  publishSnapshotAsync: () => Promise.reject(new Error('Unexpected snapshot publication.')),
  verifyPublishedSnapshotAsync: () =>
    Promise.reject(new Error('Unexpected snapshot verification.')),
  setDefaultBranchAsync: () => Promise.reject(new Error('Unexpected default branch mutation.')),
  deleteBootstrapAsync: () => Promise.reject(new Error('Unexpected bootstrap cleanup.')),
  inspectLocalRepositoryAsync: () =>
    Promise.resolve({
      exists: true,
      root: '/workspace/demo',
      fetchOriginUrls: ['https://github.com/ankhorage/demo'],
      pushOriginUrls: ['https://github.com/ankhorage/demo'],
    }),
  initializeLocalRepositoryAsync: () => Promise.reject(new Error('Unexpected Git initialization.')),
  setOriginAsync: () => Promise.reject(new Error('Unexpected origin update.')),
  reconcileRepositoryMetadataAsync: () =>
    Promise.reject(new Error('Unexpected metadata reconciliation.')),
};

/*** Create a deterministic reconciled Git gateway with observable native publication boundaries. */
function createGateway(
  calls: string[],
  publicationStates: readonly GitInitialPublicationState[],
): GitHubRepositoryReconciliationGateway {
  const states = [...publicationStates];
  return {
    ...reconciliationGateway,
    inspectInitialGitPublicationAsync: () => {
      calls.push('inspect');
      const state = states.shift();
      if (state === undefined)
        return Promise.reject(new Error('Unexpected publication inspection.'));
      return Promise.resolve(state);
    },
    createInitialGitCommitAsync: (_projectPath, _message, _branch, paths) => {
      calls.push(`commit:${paths.join(',')}`);
      return Promise.resolve('initial-commit');
    },
    pushInitialGitBranchAsync: (_projectPath, branch, commitSha) => {
      calls.push(`push:${branch}:${commitSha}`);
      return Promise.resolve();
    },
  };
}

/*** Assert that one publication operation rejects with its stable safety diagnostic. */
async function expectFailureAsync(operation: Promise<unknown>, message: string): Promise<void> {
  try {
    await operation;
  } catch (error) {
    expect(error).toHaveProperty('message', message);
    return;
  }
  throw new Error(`Expected failure: ${message}`);
}
