/*** Describe a controlled fast-forward pull from a known shared base without merge conflict resolution. */
export interface GitHubRepositoryPullOptions {
  readonly projectPath?: string;
  readonly branch: string;
  readonly expectedLocalCommitSha: string;
  readonly expectedRemoteCommitSha: string;
}
