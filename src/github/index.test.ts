import { expect, test } from 'bun:test';

import * as github from './index.js';

test('exports public GitHub operations', () => {
  expect(github.resolveGitHubRepositoryRevisionAsync).toBeFunction();
  expect(github.materializeGitHubRepositoryAsync).toBeFunction();
  expect(github.discoverGitHubRepositoriesAsync).toBeFunction();
  expect(github.discoverGitHubRepositoryBranchesAsync).toBeFunction();
  expect(github.discoverGitHubAuthenticatedUserRepositoriesAsync).toBeFunction();
  expect(github.reconcileGitHubRepositoryAsync).toBeFunction();
  expect(github.publishInitialGitRepositoryAsync).toBeFunction();
  expect(github.checkpointGitHubRepositoryAsync).toBeFunction();
  expect(github.pushGitHubRepositoryCheckpointAsync).toBeFunction();
  expect(github.pullGitHubRepositoryAsync).toBeFunction();
});
