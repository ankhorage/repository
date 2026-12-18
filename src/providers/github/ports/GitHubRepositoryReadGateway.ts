export interface GitHubRepositoryReadTarget {
  readonly name: string;
  readonly owner: string;
  readonly url: string;
}

export interface GitHubRepositoryReadMetadata {
  readonly defaultBranch: string;
  readonly id: string;
  readonly name: string;
  readonly owner: string;
  readonly url: string;
}

export interface GitHubRepositoryRevision {
  readonly commitSha: string;
  readonly treeSha: string;
}

export interface GitHubRepositoryTreeEntry {
  readonly mode: string;
  readonly path: string;
  readonly sha: string;
  readonly type: 'blob' | 'commit' | 'tree';
  readonly size?: number;
}

export interface GitHubRepositoryTree {
  readonly entries: readonly GitHubRepositoryTreeEntry[];
  readonly truncated: boolean;
}

export interface GitHubRepositoryReadGateway {
  inspectRepositoryAsync(
    target: GitHubRepositoryReadTarget,
    signal?: AbortSignal,
  ): Promise<GitHubRepositoryReadMetadata>;
  readFileAsync(
    target: GitHubRepositoryReadTarget,
    revision: string,
    path: string,
    signal?: AbortSignal,
  ): Promise<Uint8Array>;
  readTreeAsync(
    target: GitHubRepositoryReadTarget,
    treeSha: string,
    signal?: AbortSignal,
  ): Promise<GitHubRepositoryTree>;
  resolveRevisionAsync(
    target: GitHubRepositoryReadTarget,
    ref: string,
    signal?: AbortSignal,
  ): Promise<GitHubRepositoryRevision>;
}
