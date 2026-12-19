/*** Report whether a controlled pull fast-forwarded the local branch or found it already current. */
export interface GitHubRepositoryPullResult {
  readonly branch: string;
  readonly commitSha: string;
  readonly status: 'fast-forwarded' | 'up-to-date';
}
