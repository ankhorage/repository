export type GitHubRepositoryConnectionStatus = 'already-connected' | 'connected';

export interface GitHubRepositoryConnectionIdentity {
  readonly defaultBranch: 'main';
  readonly name: string;
  readonly owner: string;
  readonly url: string;
}

interface GitHubRepositoryConnectionSuccess {
  readonly repository: GitHubRepositoryConnectionIdentity;
  readonly status: GitHubRepositoryConnectionStatus;
  readonly appCommitSha?: string;
}

type GitHubRepositoryConnectionFailureKind = 'conflict' | 'recoverable-failure';

export interface GitHubRepositoryConnectionFailure {
  readonly code: string;
  readonly message: string;
  readonly stage: string;
  readonly status: GitHubRepositoryConnectionFailureKind;
  readonly repository?: GitHubRepositoryConnectionIdentity;
}

export type GitHubRepositoryConnectionResult =
  GitHubRepositoryConnectionFailure | GitHubRepositoryConnectionSuccess;
