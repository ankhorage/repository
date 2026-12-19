/*** Report a verified native initial Git publication without exposing local Git identity. */
export interface GitHubInitialGitPublicationResult {
  readonly branch: string;
  readonly commitSha: string;
  readonly repository: {
    readonly name: string;
    readonly owner: string;
    readonly url: string;
  };
  readonly status: 'published' | 'recovered';
}
