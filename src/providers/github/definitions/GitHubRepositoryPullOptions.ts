/*** Describe a controlled fast-forward pull from an approved incoming commit without merge conflict resolution. */
export interface GitHubRepositoryPullOptions {
  readonly branch: string;
  readonly expectedLocalCommitSha: string;
  readonly expectedRemoteCommitSha: string;
  readonly expectedSharedBaseCommitSha: string;
  readonly projectPath?: string;
}
