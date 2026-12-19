/** A credential-free Select option for one visible branch. */
interface GitHubRepositoryBranchDiscoveryOption {
  readonly label: string;
  readonly value: string;
}

/** Credential-free branch discovery data for one canonical GitHub repository. */
export interface GitHubRepositoryBranchDiscoveryResult {
  readonly branches: readonly string[];
  readonly branchOptions: readonly GitHubRepositoryBranchDiscoveryOption[];
  readonly repository: {
    readonly defaultBranch: string;
    readonly id: string;
    readonly name: string;
    readonly owner: string;
    readonly url: string;
  };
}
