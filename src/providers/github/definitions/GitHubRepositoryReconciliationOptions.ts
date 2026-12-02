import type { GitHubRepositoryVisibility } from './GitHubRepositoryVisibility.js';

/*** Explicit GitHub repository properties that Repository may reconcile without changing identity. */
export interface GitHubRepositorySettings {
  readonly hasIssues?: boolean;
  readonly hasProjects?: boolean;
  readonly hasWiki?: boolean;
}

/*** Describe a local Git project and the explicitly requested GitHub repository state. */
export interface GitHubRepositoryReconciliationOptions {
  readonly name: string;
  readonly owner: string;
  readonly projectPath?: string;
  readonly visibility?: GitHubRepositoryVisibility;
  readonly description?: string;
  readonly homepage?: string;
  readonly topics?: readonly string[];
  readonly settings?: GitHubRepositorySettings;
}
