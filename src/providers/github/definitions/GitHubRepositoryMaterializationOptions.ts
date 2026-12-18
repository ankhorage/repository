import type { GitHubRepositoryAuthentication } from './GitHubRepositoryDiscoveryOptions.js';

export interface GitHubRepositoryMaterializationOptions {
  readonly url: string;
  /** Defaults to anonymous access so public materialization cannot inherit server credentials. */
  readonly authentication?: GitHubRepositoryAuthentication;
  readonly destinationPath?: string;
  readonly ref?: string;
  readonly signal?: AbortSignal;
}
