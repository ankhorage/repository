import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, test } from 'bun:test';

import type { RepositoryManifest } from '@ankhorage/contracts/repository';

import type { ProjectSnapshot } from '../../../connection/definitions/ProjectSnapshot.js';
import type { GitHubRepositoryTarget } from '../ports/GitHubRepositoryGateway.js';

import { createGhCliRepositoryGateway } from './createGhCliRepositoryGateway.js';
import {
  createInitialGitCommitAsync,
  inspectInitialGitPublicationAsync,
  inspectLocalGitRepositoryAsync,
} from './reconcileGitHubRepositoryAsync.js';

const repository: RepositoryManifest = {
  defaultBranch: 'main',
  name: 'ankh-demo',
  owner: 'ankhorage',
  provider: 'github',
  url: 'https://github.com/ankhorage/ankh-demo',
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
      content: 'export {};\n',
      encoding: 'utf-8',
      mode: '100644',
      path: 'src/index.ts',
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
      return { stderr: '', stdout: '{}' };
    },
  });

  const published = await gateway.publishSnapshotAsync(target, snapshot, 'bootstrap-commit-sha');

  expect(published).toEqual({ commitSha: 'commit-sha' });

  const treeCall = calls.find(({ args }) => args[1]?.endsWith('/git/trees'));
  expect(treeCall).toBeDefined();
  expect(JSON.parse(treeCall?.input ?? '')).toEqual({
    tree: [
      {
        mode: '100644',
        path: '.ankhorage/repository.json',
        sha: 'blob-1',
        type: 'blob',
      },
      { mode: '100644', path: 'src/index.ts', sha: 'blob-2', type: 'blob' },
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
        content: '# Minikube\n',
        encoding: 'utf-8',
        mode: '100644',
        path: 'infra/minikube/README.md',
      },
      {
        content: 'FROM scratch\n',
        encoding: 'utf-8',
        mode: '100644',
        path: 'infra/minikube/app-image/Dockerfile',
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

test('inspects a literal-path root commit on the selected branch and rejects changed authorized content', async () => {
  const projectPath = await mkdtemp(join(tmpdir(), 'ankhorage-repository-git-'));
  try {
    const remotePath = join(projectPath, 'remote.git');
    await runGitAsync(projectPath, ['init', '--quiet', '--initial-branch=master']);
    await runGitAsync(projectPath, ['config', 'user.name', 'Test User']);
    await runGitAsync(projectPath, ['config', 'user.email', 'test@example.test']);
    await runGitAsync(projectPath, ['init', '--bare', '--quiet', remotePath]);
    await runGitAsync(projectPath, ['remote', 'add', 'origin', remotePath]);
    await writeFile(join(projectPath, 'package.json'), '{"name":"demo"}\n');
    await writeFile(join(projectPath, 'release*.txt'), 'authorized\n');
    await writeFile(join(projectPath, 'release-copy.txt'), 'not authorized\n');

    const paths = ['package.json', 'release*.txt'];
    const commitSha = await createInitialGitCommitAsync(
      projectPath,
      'chore: initialize repository',
      'release/initial',
      paths,
    );
    const state = await inspectInitialGitPublicationAsync(projectPath, paths);

    expect(state).toMatchObject({
      localBranch: 'release/initial',
      headCommitSha: commitSha,
      historyCommitCount: 1,
      headCommitMessage: 'chore: initialize repository',
      headCommitPaths: ['package.json', 'release*.txt'],
      headMatchesAuthorizedFiles: true,
      stagedPaths: [],
      remoteBranches: {},
    });
    expect(await runGitAsync(projectPath, ['show', '--format=', '--name-only', 'HEAD'])).toBe(
      'package.json\nrelease*.txt\n',
    );

    await writeFile(join(projectPath, 'package.json'), '{"name":"changed"}\n');

    expect(
      (await inspectInitialGitPublicationAsync(projectPath, paths)).headMatchesAuthorizedFiles,
    ).toBe(false);
  } finally {
    await rm(projectPath, { recursive: true, force: true });
  }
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

/** Run native Git against the task-owned fixture repository without a shell. */
async function runGitAsync(projectPath: string, args: readonly string[]): Promise<string> {
  const process = Bun.spawn(['git', ...args], {
    cwd: projectPath,
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(process.stdout).text(),
    new Response(process.stderr).text(),
    process.exited,
  ]);
  if (exitCode !== 0) throw new Error(`git ${args.join(' ')} failed: ${stderr}`);
  return stdout;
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
