import { fileURLToPath } from 'node:url';

import {
  type AnkhDiscoveredPackage,
  type AnkhLoadedProvider,
  createPackageRegistry,
  createProviderRegistry,
  runCli,
} from '@ankhorage/ankh';
import { expect, test } from 'bun:test';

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

test.each([['discover'], ['branches']])(
  'invokes repository %s through the canonical Ankh host',
  async (command) => {
    const provider = createRepositoryRuntimeProvider();
    const discoveredPackage = createDiscoveredPackage();
    const loadedProvider: AnkhLoadedProvider = {
      discoveredPackage,
      manifest: provider,
      providerModuleDefaultExport: provider,
      providerModulePath: 'src/cli/index.ts',
      providerModuleUrl: new URL('../index.ts', import.meta.url).href,
    };
    const stderr: string[] = [];

    const result = await runCli(['repository', command], {
      context: {
        cwd: discoveredPackage.packageRoot,
        env: {},
        version: 'test',
        writeStderr: (text) => stderr.push(text),
        writeStdout: () => undefined,
      },
      registry: createPackageRegistry([discoveredPackage]),
      providerRegistry: createProviderRegistry([loadedProvider]),
    });

    expect(result).toEqual({ exitCode: 2 });
    expect(stderr).toEqual([]);
  },
);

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
