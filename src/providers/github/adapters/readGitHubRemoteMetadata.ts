import { isString } from './ghCliJson.js';

/*** Read the repository properties that reconciliation may compare without touching other settings. */
export function readGitHubRemoteMetadata(repository: Record<string, unknown>): {
  readonly description?: string;
  readonly homepage?: string;
  readonly topics?: readonly string[];
  readonly settings: {
    readonly hasIssues?: boolean;
    readonly hasProjects?: boolean;
    readonly hasWiki?: boolean;
  };
} {
  return {
    description: typeof repository.description === 'string' ? repository.description : undefined,
    homepage: typeof repository.homepage === 'string' ? repository.homepage : undefined,
    topics:
      Array.isArray(repository.topics) && repository.topics.every(isString)
        ? repository.topics
        : undefined,
    settings: {
      ...(typeof repository.has_issues === 'boolean' ? { hasIssues: repository.has_issues } : {}),
      ...(typeof repository.has_projects === 'boolean'
        ? { hasProjects: repository.has_projects }
        : {}),
      ...(typeof repository.has_wiki === 'boolean' ? { hasWiki: repository.has_wiki } : {}),
    },
  };
}
