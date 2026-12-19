/*** Describe Devtools-authorized initial files for one native Git publication after reconciliation. */
export interface GitHubInitialGitPublicationOptions {
  readonly branch: string;
  readonly commitMessage: string;
  readonly name: string;
  readonly owner: string;
  readonly paths: readonly string[];
  readonly projectPath?: string;
}
