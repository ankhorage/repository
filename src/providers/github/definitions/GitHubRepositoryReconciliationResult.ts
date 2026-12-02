/*** Report the safe local and remote reconciliation outcome without exposing credentials. */
export interface GitHubRepositoryReconciliationResult {
  readonly status: 'adopted' | 'created' | 'reconciled';
  readonly repository: {
    readonly owner: string;
    readonly name: string;
    readonly url: string;
    readonly defaultBranch: string;
  };
  readonly initializedLocalGit: boolean;
}
