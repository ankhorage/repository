import { fileURLToPath } from 'node:url';

import { expect, test } from 'bun:test';

import {
  type AnkhDiscoveredPackage,
  type AnkhLoadedProvider,
  createPackageRegistry,
  createProviderRegistry,
  runCli,
} from '@ankhorage/ankh';

import packageJson from '../../../package.json';
import { CAPABILITIES } from '../../capabilities/index.js';

import { createRepositoryRuntimeProvider } from './createRepositoryRuntimeProvider.js';

test('uses the canonical catalog and exposes only catalog command capabilities', () => {
  const provider = createRepositoryRuntimeProvider();

  expect(provider).toMatchObject({
    id: 'repository',
    category: 'repository',
    version: packageJson.version,
  });
  expect(provider.capabilities).toBe(CAPABILITIES);
  const commandCapabilityIds = provider.commands.map(({ capability }) => capability);
  const catalogCapabilityIds = CAPABILITIES.map(({ id }) => id);

  expect(commandCapabilityIds).toHaveLength(catalogCapabilityIds.length);
  expect(new Set(commandCapabilityIds).size).toBe(commandCapabilityIds.length);
  expect(new Set(commandCapabilityIds)).toEqual(new Set(catalogCapabilityIds));
});

test.each([
  {
    command: ['discover', 'https://github.com/ankhorage/repository'],
    select: (result: Record<string, unknown>) => result.repositoryOptions,
    options: [
      { label: 'atlas', value: 'https://github.com/ankhorage/atlas' },
      { label: 'repository', value: 'https://github.com/ankhorage/repository' },
    ],
  },
  {
    command: ['branches', 'https://github.com/ankhorage/repository'],
    select: (result: Record<string, unknown>) => result.branchOptions,
    options: [
      { label: 'feature/read', value: 'feature/read' },
      { label: 'main', value: 'main' },
    ],
  },
])(
  'executes repository $command.0 through the Ankh host with request-scoped authorization',
  async ({ command, select, options }) => {
    const authorized = await runRepositoryCommandAsync(command, { GH_TOKEN: 'user-token' });
    const anonymous = await runRepositoryCommandAsync(command, {});

    for (const run of [authorized, anonymous]) {
      expect(run.result).toEqual({ exitCode: 0 });
      expect(run.stderr).toEqual([]);
      expect(select(JSON.parse(run.stdout.join('')) as Record<string, unknown>)).toEqual(options);
    }
    expect(authorized.authorizations).not.toHaveLength(0);
    expect(new Set(authorized.authorizations)).toEqual(new Set(['Bearer user-token']));
    expect(new Set(anonymous.authorizations)).toEqual(new Set([null]));
  },
);

const AMBIENT_SERVER_TOKEN = 'ambient-server-token';

/** Dispatch one repository command through the public Ankh host with a request-scoped environment. */
async function runRepositoryCommandAsync(
  command: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): Promise<{
  readonly authorizations: readonly (null | string)[];
  readonly result: { readonly exitCode: number };
  readonly stderr: readonly string[];
  readonly stdout: readonly string[];
}> {
  const provider = createRepositoryRuntimeProvider();
  const discoveredPackage = createDiscoveredPackage();
  const loadedProvider: AnkhLoadedProvider = {
    discoveredPackage,
    manifest: provider,
    providerModuleDefaultExport: provider,
    providerModulePath: 'src/cli/index.ts',
    providerModuleUrl: new URL('../index.ts', import.meta.url).href,
  };
  const authorizations: (null | string)[] = [];
  const stderr: string[] = [];
  const stdout: string[] = [];
  const originalFetch = globalThis.fetch;
  const originalToken = process.env.GITHUB_TOKEN;
  process.env.GITHUB_TOKEN = AMBIENT_SERVER_TOKEN;
  globalThis.fetch = ((input: Request | string | URL, init?: RequestInit) => {
    authorizations.push(new Headers(init?.headers).get('authorization'));
    return Promise.resolve(githubResponse(input instanceof Request ? input.url : String(input)));
  }) as typeof fetch;
  try {
    const result = await runCli(['repository', ...command], {
      context: {
        cwd: discoveredPackage.packageRoot,
        env,
        version: 'test',
        writeStderr: (text) => stderr.push(text),
        writeStdout: (text) => stdout.push(text),
      },
      registry: createPackageRegistry([discoveredPackage]),
      providerRegistry: createProviderRegistry([loadedProvider]),
    });
    expect(JSON.stringify({ authorizations, stderr, stdout })).not.toContain(AMBIENT_SERVER_TOKEN);
    return { authorizations, result, stderr, stdout };
  } finally {
    globalThis.fetch = originalFetch;
    if (originalToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = originalToken;
  }
}

/** Return the deterministic GitHub API payload for one discovery or branch request. */
function githubResponse(url: string): Response {
  const repository = (id: number, name: string): Record<string, unknown> => ({
    id,
    name,
    owner: { login: 'ankhorage' },
    html_url: `https://github.com/ankhorage/${name}`,
    default_branch: 'main',
    private: false,
  });
  if (url.endsWith('/users/ankhorage')) {
    return Response.json({
      id: 261310314,
      login: 'ankhorage',
      type: 'Organization',
      html_url: 'https://github.com/ankhorage',
    });
  }
  if (url.includes('/orgs/ankhorage/repos')) {
    return Response.json([repository(2, 'repository'), repository(1, 'atlas')]);
  }
  if (url.includes('/repos/ankhorage/repository/branches')) {
    return Response.json([{ name: 'main' }, { name: 'feature/read' }]);
  }
  if (url.endsWith('/repos/ankhorage/repository'))
    return Response.json(repository(2, 'repository'));
  return new Response('not found', { status: 404 });
}

/** Build the discovered-package record consumed by the public Ankh application host. */
function createDiscoveredPackage(): AnkhDiscoveredPackage {
  const packageRoot = fileURLToPath(new URL('../../../', import.meta.url));
  return {
    metadata: {
      capabilities: CAPABILITIES,
      category: 'repository',
      provider: './dist/cli/index.js',
    },
    packageJsonPath: `${packageRoot}package.json`,
    packageName: packageJson.name,
    packageRoot,
    source: 'current-package',
  };
}
