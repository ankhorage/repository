/** A credential-free Select option for one visible branch. */
interface GitHubRepositoryBranchDiscoveryOption {
  readonly label: string;
  readonly value: string;
}

/** Credential-free branch discovery data for one canonical GitHub repository. */
export interface GitHubRepositoryBranchDiscoveryResult {
  readonly repository: {
    readonly id: string;
    readonly owner: string;
    readonly name: string;
    readonly url: string;
    readonly defaultBranch: string;
  };
  readonly branches: readonly string[];
  readonly branchOptions: readonly GitHubRepositoryBranchDiscoveryOption[];
}
