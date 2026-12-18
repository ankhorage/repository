import type { GitHubRepositoryVisibility } from './GitHubRepositoryVisibility.js';

export interface GitHubRepositoryConnectionOptions {
  readonly name?: string;
  readonly owner?: string;
  readonly projectPath?: string;
  readonly visibility?: GitHubRepositoryVisibility;
}
