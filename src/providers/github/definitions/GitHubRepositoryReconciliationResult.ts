import type { GitHubRepositoryConnectionIdentity } from './GitHubRepositoryConnectionResult.js';

/*** Report the safe local and remote reconciliation outcome without exposing credentials. */
export interface GitHubRepositoryReconciliationResult {
  readonly status: 'adopted' | 'created' | 'reconciled';
  readonly repository: GitHubRepositoryConnectionIdentity;
  readonly initializedLocalGit: boolean;
}
