import { expect, test } from 'bun:test';

import type {
  GitHubRepositorySynchronizationGateway,
  GitRepositorySynchronizationState,
} from '../ports/GitHubRepositoryGateway.js';

import { checkpointGitHubRepositoryAsync } from './checkpointGitHubRepositoryAsync.js';
import { pullGitHubRepositoryAsync } from './pullGitHubRepositoryAsync.js';
import { pushGitHubRepositoryCheckpointAsync } from './pushGitHubRepositoryCheckpointAsync.js';

const baseCommitSha = 'a'.repeat(40);
const checkpointCommitSha = 'b'.repeat(40);
const remoteCommitSha = 'c'.repeat(40);

test('creates an explicit allowlisted checkpoint from the exact reviewed local base', async () => {
  const calls: string[] = [];

  const result = await checkpointGitHubRepositoryAsync(
    {
      projectPath: '/workspace/demo',
      branch: 'main',
      expectedBaseCommitSha: baseCommitSha,
      commitMessage: 'feat: checkpoint reviewed authoring changes',
      paths: ['src/app.ts', 'app.manifest.json'],
    },
    { gateway: createGateway(calls, [cleanState]) },
  );

  expect(result).toEqual({ branch: 'main', baseCommitSha, commitSha: checkpointCommitSha });
  expect(calls).toEqual(['inspect:main', 'checkpoint:src/app.ts,app.manifest.json']);
});

test('rejects staged state and secret-shaped checkpoint paths before committing', async () => {
  const stagedCalls: string[] = [];
  await expectFailureAsync(
    checkpointGitHubRepositoryAsync(checkpointOptions, {
      gateway: createGateway(stagedCalls, [{ ...cleanState, hasStagedChanges: true }]),
    }),
    'Existing staged files prevent checkpoint creation.',
  );
  await expectFailureAsync(
    checkpointGitHubRepositoryAsync(
      { ...checkpointOptions, paths: ['.env.production'] },
      { gateway: createGateway([], []) },
    ),
    'Checkpoint paths must be safe reviewed project-relative files.',
  );
  expect(stagedCalls).toEqual(['inspect:main']);
});

test('pushes only a fast-forward checkpoint against the exact remote base and verifies the ref', async () => {
  const calls: string[] = [];
  const before: GitRepositorySynchronizationState = {
    ...cleanState,
    localCommitSha: checkpointCommitSha,
    remoteCommitSha: baseCommitSha,
    mergeBaseCommitSha: baseCommitSha,
    relation: 'ahead',
  };
  const after: GitRepositorySynchronizationState = {
    ...cleanState,
    localCommitSha: checkpointCommitSha,
    remoteCommitSha: checkpointCommitSha,
    mergeBaseCommitSha: checkpointCommitSha,
    relation: 'equal',
  };

  const result = await pushGitHubRepositoryCheckpointAsync(
    {
      projectPath: '/workspace/demo',
      branch: 'main',
      expectedLocalCommitSha: checkpointCommitSha,
      expectedRemoteCommitSha: baseCommitSha,
    },
    { gateway: createGateway(calls, [before, after]) },
  );

  expect(result).toEqual({ branch: 'main', commitSha: checkpointCommitSha });
  expect(calls).toEqual(['inspect:main', `push:main:${checkpointCommitSha}`, 'inspect:main']);
});

test('rejects remote divergence before a push and never requests a force update', async () => {
  const calls: string[] = [];
  await expectFailureAsync(
    pushGitHubRepositoryCheckpointAsync(
      {
        projectPath: '/workspace/demo',
        branch: 'main',
        expectedLocalCommitSha: checkpointCommitSha,
        expectedRemoteCommitSha: baseCommitSha,
      },
      {
        gateway: createGateway(calls, [
          {
            ...cleanState,
            localCommitSha: checkpointCommitSha,
            remoteCommitSha,
            mergeBaseCommitSha: baseCommitSha,
            relation: 'diverged',
          },
        ]),
      },
    ),
    'Remote revision no longer matches the expected push base.',
  );
  expect(calls).toEqual(['inspect:main']);
});

test('fast-forwards a clean branch from the known base but rejects diverged inbound history before mutation', async () => {
  const calls: string[] = [];
  const behind: GitRepositorySynchronizationState = {
    ...cleanState,
    remoteCommitSha,
    mergeBaseCommitSha: baseCommitSha,
    relation: 'behind',
  };
  const equal: GitRepositorySynchronizationState = {
    ...cleanState,
    localCommitSha: remoteCommitSha,
    remoteCommitSha,
    mergeBaseCommitSha: remoteCommitSha,
    relation: 'equal',
  };

  const result = await pullGitHubRepositoryAsync(pullOptions, {
    gateway: createGateway(calls, [behind, equal]),
  });

  expect(result).toEqual({ branch: 'main', status: 'fast-forwarded', commitSha: remoteCommitSha });
  expect(calls).toEqual(['inspect:main', `fast-forward:main:${remoteCommitSha}`, 'inspect:main']);

  const divergentCalls: string[] = [];
  await expectFailureAsync(
    pullGitHubRepositoryAsync(pullOptions, {
      gateway: createGateway(divergentCalls, [{ ...behind, relation: 'diverged' }]),
    }),
    'Remote history diverged from the local branch; resolve conflicts before pull.',
  );
  expect(divergentCalls).toEqual(['inspect:main']);
});

test('rejects an unreviewed inbound remote commit before requesting a fast-forward', async () => {
  const calls: string[] = [];
  const changedRemoteCommitSha = 'd'.repeat(40);

  await expectFailureAsync(
    pullGitHubRepositoryAsync(pullOptions, {
      gateway: createGateway(calls, [
        {
          ...cleanState,
          remoteCommitSha: changedRemoteCommitSha,
          mergeBaseCommitSha: baseCommitSha,
          relation: 'behind',
        },
      ]),
    }),
    'Inbound remote revision no longer matches the reviewed commit.',
  );

  expect(calls).toEqual(['inspect:main']);
});

const checkpointOptions = {
  projectPath: '/workspace/demo',
  branch: 'main',
  expectedBaseCommitSha: baseCommitSha,
  commitMessage: 'feat: checkpoint reviewed authoring changes',
  paths: ['src/app.ts'],
};

const pullOptions = {
  projectPath: '/workspace/demo',
  branch: 'main',
  expectedLocalCommitSha: baseCommitSha,
  expectedSharedBaseCommitSha: baseCommitSha,
  expectedRemoteCommitSha: remoteCommitSha,
};

const cleanState: GitRepositorySynchronizationState = {
  localBranch: 'main',
  localCommitSha: baseCommitSha,
  remoteCommitSha: baseCommitSha,
  mergeBaseCommitSha: baseCommitSha,
  relation: 'equal',
  hasStagedChanges: false,
  worktreeClean: true,
};

/*** Create a deterministic fake gateway that records each bounded native Git boundary call. */
function createGateway(
  calls: string[],
  states: readonly GitRepositorySynchronizationState[],
): GitHubRepositorySynchronizationGateway {
  const remainingStates = [...states];
  return {
    inspectGitSynchronizationAsync: (_projectPath, branch) => {
      calls.push(`inspect:${branch}`);
      const state = remainingStates.shift();
      return state === undefined
        ? Promise.reject(new Error('Unexpected synchronization inspection.'))
        : Promise.resolve(state);
    },
    createGitCheckpointAsync: (_projectPath, _message, paths) => {
      calls.push(`checkpoint:${paths.join(',')}`);
      return Promise.resolve(checkpointCommitSha);
    },
    pushGitCheckpointAsync: (_projectPath, branch, commitSha) => {
      calls.push(`push:${branch}:${commitSha}`);
      return Promise.resolve();
    },
    fastForwardGitBranchAsync: (_projectPath, branch, commitSha) => {
      calls.push(`fast-forward:${branch}:${commitSha}`);
      return Promise.resolve(commitSha);
    },
  };
}

/*** Assert that an operation fails at its safety boundary without invoking a later mutation. */
async function expectFailureAsync(operation: Promise<unknown>, message: string): Promise<void> {
  try {
    await operation;
  } catch (error) {
    expect(error).toHaveProperty('message', message);
    return;
  }
  throw new Error(`Expected failure: ${message}`);
}
