/*** Report the safe local and remote reconciliation outcome without exposing credentials. */
export interface GitHubRepositoryReconciliationResult {
  readonly initializedLocalGit: boolean;
  readonly repository: {
    readonly defaultBranch: string;
    readonly name: string;
    readonly owner: string;
    readonly url: string;
  };
  readonly status: 'adopted' | 'created' | 'reconciled';
}
