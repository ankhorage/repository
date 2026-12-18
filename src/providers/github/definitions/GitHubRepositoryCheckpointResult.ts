/*** Report the immutable local checkpoint created from one expected base revision. */
export interface GitHubRepositoryCheckpointResult {
  readonly baseCommitSha: string;
  readonly branch: string;
  readonly commitSha: string;
}
