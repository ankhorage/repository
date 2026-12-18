/*** Describe a non-force push of one locally reviewed checkpoint against the expected remote base. */
export interface GitHubRepositoryPushOptions {
  readonly branch: string;
  readonly expectedLocalCommitSha: string;
  readonly expectedRemoteCommitSha: string;
  readonly projectPath?: string;
}
