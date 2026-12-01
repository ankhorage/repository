import type { Capability } from '@ankhorage/contracts/capability';

/*** Publish Repository's executable operations for Ankh discovery. */
export const CAPABILITIES = [
  {
    id: 'repository.connect',
    owner: '@ankhorage/repository',
    access: ['invoke'],
    binding: { kind: 'action', bindableAs: ['target'] },
    label: 'Connect repository',
    description: 'Create or safely resume a source repository connection.',
  },
  {
    id: 'repository.materialize',
    owner: '@ankhorage/repository',
    access: ['invoke'],
    binding: { kind: 'action', bindableAs: ['target'] },
    label: 'Materialize repository',
    description: 'Materialize a GitHub repository revision as a local filesystem snapshot.',
  },
  {
    id: 'repository.discover',
    owner: '@ankhorage/repository',
    access: ['invoke'],
    binding: { kind: 'api', bindableAs: ['target'] },
    label: 'Discover repositories',
    description: 'Discover repositories visible for one GitHub owner or repository query.',
    input: {
      schema: {
        type: 'object',
        required: ['source'],
        properties: { source: { type: 'string' } },
      },
    },
    output: {
      schema: {
        type: 'object',
        required: ['owner', 'repositories', 'repositoryOptions'],
        properties: {
          owner: {
            type: 'object',
            required: ['login', 'type', 'url'],
            properties: {
              login: { type: 'string' },
              type: { type: 'string', enum: ['organization', 'user'] },
              url: { type: 'string' },
            },
          },
          repositories: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'name', 'owner', 'url', 'visibility'],
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                owner: { type: 'string' },
                url: { type: 'string' },
                visibility: { type: 'string', enum: ['internal', 'private', 'public'] },
              },
            },
          },
          repositoryOptions: {
            type: 'array',
            items: {
              type: 'object',
              required: ['label', 'value'],
              properties: {
                label: { type: 'string' },
                value: { type: 'string' },
              },
            },
          },
          selectedRepository: {
            type: 'object',
            required: ['id', 'name', 'owner', 'url', 'visibility'],
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              owner: { type: 'string' },
              url: { type: 'string' },
              visibility: { type: 'string', enum: ['internal', 'private', 'public'] },
            },
          },
        },
      },
    },
  },
  {
    id: 'repository.branches',
    owner: '@ankhorage/repository',
    access: ['invoke'],
    binding: { kind: 'api', bindableAs: ['target'] },
    label: 'Discover repository branches',
    description:
      'Discover branches and the actual default branch for one visible GitHub repository.',
    input: {
      schema: {
        type: 'object',
        required: ['url'],
        properties: { url: { type: 'string' } },
      },
    },
    output: {
      schema: {
        type: 'object',
        required: ['repository', 'branches', 'branchOptions'],
        properties: {
          repository: {
            type: 'object',
            required: ['id', 'owner', 'name', 'url', 'defaultBranch'],
            properties: {
              id: { type: 'string' },
              owner: { type: 'string' },
              name: { type: 'string' },
              url: { type: 'string' },
              defaultBranch: { type: 'string' },
            },
          },
          branches: { type: 'array', items: { type: 'string' } },
          branchOptions: {
            type: 'array',
            items: {
              type: 'object',
              required: ['label', 'value'],
              properties: {
                label: { type: 'string' },
                value: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
] as const satisfies readonly Capability[];
