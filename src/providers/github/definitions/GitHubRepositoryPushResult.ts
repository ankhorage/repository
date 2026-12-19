/*** Report the exact remote revision confirmed after a non-force checkpoint push. */
export interface GitHubRepositoryPushResult {
  readonly branch: string;
  readonly commitSha: string;
}
