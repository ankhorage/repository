/*** Report a verified native initial Git publication without exposing local Git identity. */
export interface GitHubInitialGitPublicationResult {
  readonly status: 'published' | 'recovered';
  readonly repository: {
    readonly owner: string;
    readonly name: string;
    readonly url: string;
  };
  readonly branch: string;
  readonly commitSha: string;
}
