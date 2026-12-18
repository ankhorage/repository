export interface GitHubRepositoryMaterializationResult {
  readonly diagnostics: readonly GitHubRepositoryMaterializationDiagnostic[];
  readonly repository: {
    readonly defaultBranch: string;
    readonly name: string;
    readonly owner: string;
    readonly url: string;
  };
  readonly revision: string;
  readonly rootPath: string;
  readonly cleanupAsync: () => Promise<void>;
}

export interface GitHubRepositoryMaterializationDiagnostic {
  readonly code: 'symlink-skipped';
  readonly message: string;
  readonly path: string;
  readonly severity: 'warning';
}
