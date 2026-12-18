/*** Describe one explicitly reviewed, allowlisted local checkpoint based on an exact current revision. */
export interface GitHubRepositoryCheckpointOptions {
  readonly projectPath?: string;
  readonly branch: string;
  readonly expectedBaseCommitSha: string;
  readonly commitMessage: string;
  readonly paths: readonly string[];
}
