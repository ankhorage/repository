/*** Report the immutable local checkpoint created from one expected base revision. */
export interface GitHubRepositoryCheckpointResult {
  readonly branch: string;
  readonly baseCommitSha: string;
  readonly commitSha: string;
}
