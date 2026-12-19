/*** Describe one explicitly reviewed, allowlisted local checkpoint based on an exact current revision. */
export interface GitHubRepositoryCheckpointOptions {
  readonly branch: string;
  readonly commitMessage: string;
  readonly expectedBaseCommitSha: string;
  readonly paths: readonly string[];
  readonly projectPath?: string;
}
