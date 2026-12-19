import { expect, test } from 'bun:test';

import type { GitHubRepositoryBranchDiscoveryGateway } from '../ports/GitHubRepositoryDiscoveryGateway.js';
import type { GitHubRepositoryReadGateway } from '../ports/GitHubRepositoryReadGateway.js';

import { discoverGitHubRepositoryBranchesWithGatewayAsync } from './discoverGitHubRepositoryBranchesWithGatewayAsync.js';

test('returns the canonical repository default branch with every visible branch name', async () => {
  const requests: { readonly name: string; readonly owner: string }[] = [];
  const result = await discoverGitHubRepositoryBranchesWithGatewayAsync(
    { url: 'https://github.com/alias/example' },
    createGateway(requests),
  );

  expect(requests).toEqual([{ owner: 'canonical-owner', name: 'canonical-repository' }]);
  expect(result).toEqual({
    repository: {
      defaultBranch: 'main',
      id: '42',
      name: 'canonical-repository',
      owner: 'canonical-owner',
      url: 'https://github.com/canonical-owner/canonical-repository',
    },
    branches: ['draft', 'feature/read', 'main'],
    branchOptions: [
      { label: 'draft', value: 'draft' },
      { label: 'feature/read', value: 'feature/read' },
      { label: 'main', value: 'main' },
    ],
  });
});

/** Create a deterministic branch gateway whose metadata identity differs from the input URL. */
function createGateway(
  requests: { readonly name: string; readonly owner: string }[],
): Pick<GitHubRepositoryReadGateway, 'inspectRepositoryAsync'> &
  GitHubRepositoryBranchDiscoveryGateway {
  return {
    inspectRepositoryAsync: () =>
      Promise.resolve({
        id: '42',
        owner: 'canonical-owner',
        name: 'canonical-repository',
        url: 'https://github.com/canonical-owner/canonical-repository',
        defaultBranch: 'main',
      }),
    listRepositoryBranchesAsync: (target) => {
      requests.push(target);
      return Promise.resolve(['draft', 'feature/read']);
    },
  };
}
