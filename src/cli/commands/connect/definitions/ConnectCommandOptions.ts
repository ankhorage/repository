import type { GitHubRepositoryVisibility } from '../../../../providers/github/definitions/GitHubRepositoryVisibility.js';

export interface ConnectCommandOptions {
  readonly visibility: GitHubRepositoryVisibility;
  readonly name?: string;
  readonly owner?: string;
  readonly projectPath?: string;
}
