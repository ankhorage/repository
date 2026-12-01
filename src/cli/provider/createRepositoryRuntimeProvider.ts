import type { AnkhRuntimeCommandProvider } from '@ankhorage/ankh';
import type { Capability } from '@ankhorage/contracts/capability';

import packageJson from '../../../package.json';
import { CAPABILITIES } from '../../capabilities/index.js';
import { runBranchesCommandAsync } from '../commands/branches/runBranchesCommandAsync.js';
import { runConnectCommandAsync } from '../commands/connect/runConnectCommandAsync.js';
import { runDiscoverCommandAsync } from '../commands/discover/runDiscoverCommandAsync.js';
import { runMaterializeCommandAsync } from '../commands/materialize/runMaterializeCommandAsync.js';

const CONNECT_CAPABILITY_ID: Capability['id'] = 'repository.connect';
const MATERIALIZE_CAPABILITY_ID: Capability['id'] = 'repository.materialize';
const DISCOVER_CAPABILITY_ID: Capability['id'] = 'repository.discover';
const BRANCHES_CAPABILITY_ID: Capability['id'] = 'repository.branches';

/*** Create the package-level Ankh provider for repository discovery, connection, and materialization. */
export function createRepositoryRuntimeProvider(): AnkhRuntimeCommandProvider {
  return {
    id: 'repository',
    category: 'repository',
    version: packageJson.version,
    capabilities: CAPABILITIES,
    commands: [
      {
        path: ['connect'],
        capability: CONNECT_CAPABILITY_ID,
        summary: 'Create or safely resume a source repository connection.',
      },
      {
        path: ['materialize'],
        capability: MATERIALIZE_CAPABILITY_ID,
        summary: 'Materialize a GitHub repository URL as a local filesystem snapshot.',
      },
      {
        path: ['discover'],
        capability: DISCOVER_CAPABILITY_ID,
        summary: 'Discover repositories visible to the configured GitHub server identity.',
      },
      {
        path: ['branches'],
        capability: BRANCHES_CAPABILITY_ID,
        summary: 'Discover branches for one GitHub repository visible to the server identity.',
      },
    ],
    handlers: [
      { path: ['connect'], handler: runConnectCommandAsync },
      { path: ['materialize'], handler: runMaterializeCommandAsync },
      { path: ['discover'], handler: runDiscoverCommandAsync },
      { path: ['branches'], handler: runBranchesCommandAsync },
    ],
  } satisfies AnkhRuntimeCommandProvider;
}
