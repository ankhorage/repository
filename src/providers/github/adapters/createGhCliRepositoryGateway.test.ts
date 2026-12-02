import type { RepositoryManifest } from '@ankhorage/contracts/repository';
import { expect, test } from 'bun:test';

import type { ProjectSnapshot } from '../../../connection/definitions/ProjectSnapshot.js';
import type { GitHubRepositoryTarget } from '../ports/GitHubRepositoryGateway.js';
import { createGhCliRepositoryGateway } from './createGhCliRepositoryGateway.js';
import { inspectLocalGitRepositoryAsync } from './reconcileGitHubRepositoryAsync.js';

const repository: RepositoryManifest = {
  provider: 'github',
  owner: 'ankhorage',
  name: 'ankh-demo',
  url: 'https://github.com/ankhorage/ankh-demo',
  defaultBranch: 'main',
};

const target: GitHubRepositoryTarget = {
  ...repository,
  visibility: 'private',
};

const snapshot: ProjectSnapshot = {
  projectPath: '/workspace/apps/demo',
  repository,
  entries: [
    {
      path: '.ankhorage/repository.json',
      mode: '100644',
      content: `${JSON.stringify(repository)}\n`,
      encoding: 'utf-8',
    },
    {
      path: 'src/index.ts',
      mode: '100644',
      content: 'export {};\n',
      encoding: 'utf-8',
    },
  ],
};

test('publishes a complete snapshot tree without inheriting bootstrap files', async () => {
  const calls: { readonly args: readonly string[]; readonly input?: string }[] = [];
  let blobIndex = 0;
  const gateway = createGhCliRepositoryGateway({
    runAsync: async (args, input) => {
      await Promise.resolve();
      calls.push({ args, input });
      const endpoint = args[1] ?? '';
      if (endpoint.endsWith('/git/blobs')) {
        blobIndex += 1;
        return { stdout: JSON.stringify({ sha: `blob-${blobIndex}` }), stderr: '' };
      }
      if (endpoint.endsWith('/git/trees')) {
        return { stdout: JSON.stringify({ sha: 'tree-sha' }), stderr: '' };
      }
      if (endpoint.endsWith('/git/commits')) {
        return { stdout: JSON.stringify({ sha: 'commit-sha' }), stderr: '' };
      }
      return { stdout: '{}', stderr: '' };
    },
  });

  const published = await gateway.publishSnapshotAsync(target, snapshot, 'bootstrap-commit-sha');

  expect(published).toEqual({ commitSha: 'commit-sha' });

  const treeCall = calls.find(({ args }) => args[1]?.endsWith('/git/trees'));
  expect(treeCall).toBeDefined();
  expect(JSON.parse(treeCall?.input ?? '')).toEqual({
    tree: [
      {
        path: '.ankhorage/repository.json',
        mode: '100644',
        type: 'blob',
        sha: 'blob-1',
      },
      { path: 'src/index.ts', mode: '100644', type: 'blob', sha: 'blob-2' },
    ],
  });
});

test('verifies snapshot files while ignoring recursive tree directory entries', async () => {
  const gateway = createVerificationGateway([
    { path: '.ankhorage', mode: '040000', type: 'tree', sha: 'directory-1' },
    {
      path: '.ankhorage/repository.json',
      mode: '100644',
      type: 'blob',
      sha: 'blob-1',
    },
    { path: 'src', mode: '040000', type: 'tree', sha: 'directory-2' },
    { path: 'src/index.ts', mode: '100644', type: 'blob', sha: 'blob-2' },
  ]);

  const result = await gateway.verifyPublishedSnapshotAsync(target, snapshot, 'commit-sha');

  expect(result).toBeUndefined();
});

test('verifies equivalent path sets with locale-sensitive path ordering', async () => {
  const localeSensitiveSnapshot: ProjectSnapshot = {
    ...snapshot,
    entries: [
      ...snapshot.entries,
      {
        path: 'infra/minikube/README.md',
        mode: '100644',
        content: '# Minikube\n',
        encoding: 'utf-8',
      },
      {
        path: 'infra/minikube/app-image/Dockerfile',
        mode: '100644',
        content: 'FROM scratch\n',
        encoding: 'utf-8',
      },
    ],
  };
  const gateway = createVerificationGateway([
    {
      path: '.ankhorage/repository.json',
      mode: '100644',
      type: 'blob',
      sha: 'blob-1',
    },
    { path: 'infra/minikube/README.md', mode: '100644', type: 'blob', sha: 'blob-2' },
    {
      path: 'infra/minikube/app-image/Dockerfile',
      mode: '100644',
      type: 'blob',
      sha: 'blob-3',
    },
    { path: 'src/index.ts', mode: '100644', type: 'blob', sha: 'blob-4' },
  ]);

  const result = await gateway.verifyPublishedSnapshotAsync(
    target,
    localeSensitiveSnapshot,
    'commit-sha',
  );

  expect(result).toBeUndefined();
});

test('rejects an unexpected bootstrap blob in the published snapshot', async () => {
  const gateway = createVerificationGateway([
    {
      path: '.ankhorage/repository.json',
      mode: '100644',
      type: 'blob',
      sha: 'blob-1',
    },
    { path: '.ankhorage-bootstrap', mode: '100644', type: 'blob', sha: 'bootstrap-blob' },
    { path: 'src/index.ts', mode: '100644', type: 'blob', sha: 'blob-2' },
  ]);

  let rejection: unknown;
  try {
    await gateway.verifyPublishedSnapshotAsync(target, snapshot, 'commit-sha');
  } catch (error) {
    rejection = error;
  }

  expect(rejection).toBeInstanceOf(Error);
  expect((rejection as Error).message).toBe(
    'Published tree does not match the complete project snapshot.',
  );
});

test('inspects every configured fetch and push origin URL', async () => {
  const calls: string[][] = [];
  const result = await inspectLocalGitRepositoryAsync('/workspace/demo', (_path, args) => {
    calls.push([...args]);
    if (args[0] === 'rev-parse')
      return Promise.resolve({ stdout: '/workspace/demo\n', stderr: '' });
    if (args.includes('--push')) {
      return Promise.resolve({
        stdout: 'git@github.com:ankhorage/demo.git\ngit@github.com:ankhorage/demo-mirror.git\n',
        stderr: '',
      });
    }
    return Promise.resolve({
      stdout:
        'https://github.com/ankhorage/demo.git\nhttps://github.com/ankhorage/demo-mirror.git\n',
      stderr: '',
    });
  });

  expect(result).toEqual({
    exists: true,
    root: '/workspace/demo',
    fetchOriginUrls: [
      'https://github.com/ankhorage/demo.git',
      'https://github.com/ankhorage/demo-mirror.git',
    ],
    pushOriginUrls: [
      'git@github.com:ankhorage/demo.git',
      'git@github.com:ankhorage/demo-mirror.git',
    ],
  });
  expect(calls).toEqual([
    ['rev-parse', '--show-toplevel'],
    ['remote', 'get-url', '--all', 'origin'],
    ['remote', 'get-url', '--push', '--all', 'origin'],
  ]);
});

test('propagates unexpected local Git inspection failures', async () => {
  await expectFailureAsync(
    inspectLocalGitRepositoryAsync('/workspace/demo', () =>
      Promise.reject(new Error('git command failed (128): permission denied')),
    ),
    'git command failed (128): permission denied',
  );
});

/*** Assert that a local Git inspection failure is preserved exactly. */
async function expectFailureAsync(operation: Promise<unknown>, message: string): Promise<void> {
  try {
    await operation;
  } catch (error) {
    expect(error).toHaveProperty('message', message);
    return;
  }
  throw new Error(`Expected failure: ${message}`);
}

function createVerificationGateway(tree: readonly Record<string, unknown>[]) {
  return createGhCliRepositoryGateway({
    runAsync: async (args) => {
      await Promise.resolve();
      const endpoint = args[1] ?? '';
      if (endpoint.endsWith('/git/ref/heads/main')) {
        return {
          stdout: JSON.stringify({ object: { sha: 'commit-sha' } }),
          stderr: '',
        };
      }
      if (endpoint.includes('/contents/.ankhorage/repository.json')) {
        return {
          stdout: JSON.stringify({
            content: Buffer.from(JSON.stringify(repository), 'utf8').toString('base64'),
          }),
          stderr: '',
        };
      }
      if (endpoint.includes('/git/trees/commit-sha?recursive=1')) {
        return { stdout: JSON.stringify({ tree }), stderr: '' };
      }
      throw new Error(`Unexpected gh call: ${args.join(' ')}`);
    },
  });
}
