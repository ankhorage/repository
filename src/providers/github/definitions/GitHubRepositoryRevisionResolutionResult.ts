/** A verified GitHub repository identity and the immutable revision selected from its URL. */
export interface GitHubRepositoryRevisionResolutionResult {
  readonly repository: {
    readonly defaultBranch: string;
    readonly id: string;
    readonly name: string;
    readonly owner: string;
    readonly url: string;
  };
  readonly revision: {
    readonly commitSha: string;
    readonly ref: string;
  };
}
