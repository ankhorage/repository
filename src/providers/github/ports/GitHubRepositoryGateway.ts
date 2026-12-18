import type { RepositoryManifest } from '@ankhorage/contracts/repository';

import type { ProjectSnapshot } from '../../../connection/definitions/ProjectSnapshot.js';
import type { GitHubRepositorySettings } from '../definitions/GitHubRepositoryReconciliationOptions.js';
import type { GitHubRepositoryVisibility } from '../definitions/GitHubRepositoryVisibility.js';

export interface GitHubRepositoryTarget {
  readonly owner: string;
  readonly name: string;
  readonly visibility: GitHubRepositoryVisibility;
  readonly url: string;
  readonly defaultBranch: 'main';
}

export interface GitHubRemoteRepository {
  readonly exists: boolean;
  readonly owner: string;
  readonly name: string;
  readonly url: string;
  readonly visibility?: GitHubRepositoryVisibility;
  readonly defaultBranch?: string;
  readonly mainCommitSha?: string;
  readonly mainManifest?: RepositoryManifest;
  readonly bootstrapCommitSha?: string;
  readonly bootstrapMarker?: string;
  readonly description?: string;
  readonly homepage?: string;
  readonly topics?: readonly string[];
  readonly settings?: GitHubRepositorySettings;
}

interface LocalGitRepository {
  readonly exists: boolean;
  readonly root?: string;
  readonly fetchOriginUrls: readonly string[];
  readonly pushOriginUrls: readonly string[];
}

export interface GitInitialPublicationState {
  readonly identityConfigured: boolean;
  readonly localBranch?: string;
  readonly headCommitSha?: string;
  readonly historyCommitCount: number;
  readonly headCommitMessage?: string;
  readonly headCommitPaths: readonly string[];
  readonly headMatchesAuthorizedFiles: boolean;
  readonly stagedPaths: readonly string[];
  readonly remoteBranches: Readonly<Record<string, string>>;
}

export interface GitHubBootstrap {
  readonly commitSha: string;
  readonly branch: 'ankh-bootstrap';
}

export interface GitHubPublishedSnapshot {
  readonly commitSha: string;
}

export interface GitHubRepositoryGateway {
  assertAvailableAsync(): Promise<void>;
  assertAuthenticatedAsync(): Promise<void>;
  getAuthenticatedOwnerAsync(): Promise<string>;
  inspectRepositoryAsync(target: GitHubRepositoryTarget): Promise<GitHubRemoteRepository>;
  createRepositoryAsync(target: GitHubRepositoryTarget): Promise<void>;
  initializeBootstrapAsync(target: GitHubRepositoryTarget): Promise<GitHubBootstrap>;
  publishSnapshotAsync(
    target: GitHubRepositoryTarget,
    snapshot: ProjectSnapshot,
    parentCommitSha: string,
  ): Promise<GitHubPublishedSnapshot>;
  verifyPublishedSnapshotAsync(
    target: GitHubRepositoryTarget,
    snapshot: ProjectSnapshot,
    commitSha: string,
  ): Promise<void>;
  setDefaultBranchAsync(target: GitHubRepositoryTarget): Promise<void>;
  deleteBootstrapAsync(target: GitHubRepositoryTarget, bootstrap: GitHubBootstrap): Promise<void>;
}

/*** Extend the snapshot gateway with the non-destructive operations used by repository setup. */
export interface GitHubRepositoryReconciliationGateway extends GitHubRepositoryGateway {
  inspectLocalRepositoryAsync(projectPath: string): Promise<LocalGitRepository>;
  initializeLocalRepositoryAsync(projectPath: string): Promise<void>;
  setOriginAsync(projectPath: string, url: string): Promise<void>;
  reconcileRepositoryMetadataAsync(
    target: GitHubRepositoryTarget,
    desired: {
      readonly description?: string;
      readonly homepage?: string;
      readonly topics?: readonly string[];
      readonly settings?: GitHubRepositorySettings;
    },
  ): Promise<void>;
  inspectInitialGitPublicationAsync(
    projectPath: string,
    authorizedPaths: readonly string[],
  ): Promise<GitInitialPublicationState>;
  createInitialGitCommitAsync(
    projectPath: string,
    message: string,
    branch: string,
    paths: readonly string[],
  ): Promise<string>;
  pushInitialGitBranchAsync(projectPath: string, branch: string, commitSha: string): Promise<void>;
}

export interface GitRepositorySynchronizationState {
  readonly localBranch?: string;
  readonly localCommitSha?: string;
  readonly remoteCommitSha?: string;
  readonly mergeBaseCommitSha?: string;
  readonly relation?: 'ahead' | 'behind' | 'diverged' | 'equal';
  readonly hasStagedChanges: boolean;
  readonly worktreeClean: boolean;
}

/*** Isolate native Git checkpoint, push, and fast-forward operations behind an explicit sync boundary. */
export interface GitHubRepositorySynchronizationGateway {
  inspectGitSynchronizationAsync(
    projectPath: string,
    branch: string,
  ): Promise<GitRepositorySynchronizationState>;
  createGitCheckpointAsync(
    projectPath: string,
    message: string,
    paths: readonly string[],
  ): Promise<string>;
  pushGitCheckpointAsync(projectPath: string, branch: string, commitSha: string): Promise<void>;
  fastForwardGitBranchAsync(
    projectPath: string,
    branch: string,
    commitSha: string,
  ): Promise<string>;
}
