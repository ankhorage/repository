/*** Describe a controlled fast-forward pull from an approved incoming commit without merge conflict resolution. */
export interface GitHubRepositoryPullOptions {
  readonly projectPath?: string;
  readonly branch: string;
  readonly expectedLocalCommitSha: string;
  readonly expectedSharedBaseCommitSha: string;
  readonly expectedRemoteCommitSha: string;
}
