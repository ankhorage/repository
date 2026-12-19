import type { RepositoryManifest } from '@ankhorage/contracts/repository';

export type RepositoryConnectionStatus = 'already-connected' | 'connected';

interface RepositoryConnectionSuccess {
  readonly repository: RepositoryManifest;
  readonly status: RepositoryConnectionStatus;
  readonly appCommitSha?: string;
}

export interface RepositoryConnectionFailure {
  readonly code: string;
  readonly message: string;
  readonly stage: string;
  readonly status: 'conflict' | 'recoverable-failure';
  readonly repository?: RepositoryManifest;
}

export type RepositoryConnectionResult = RepositoryConnectionFailure | RepositoryConnectionSuccess;
