/*** Describe Devtools-authorized initial files for one native Git publication after reconciliation. */
export interface GitHubInitialGitPublicationOptions {
  readonly owner: string;
  readonly name: string;
  readonly projectPath?: string;
  readonly branch: string;
  readonly commitMessage: string;
  readonly paths: readonly string[];
}
