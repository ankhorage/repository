import type { RepositoryManifest } from '@ankhorage/contracts/repository';

import type { ProjectSnapshot } from '../../../connection/definitions/ProjectSnapshot.js';
import type { GitHubRepositorySettings } from '../definitions/GitHubRepositoryReconciliationOptions.js';
import type { GitHubRepositoryVisibility } from '../definitions/GitHubRepositoryVisibility.js';

export interface GitHubRepositoryTarget {
  readonly defaultBranch: 'main';
  readonly name: string;
  readonly owner: string;
  readonly url: string;
  readonly visibility: GitHubRepositoryVisibility;
}

export interface GitHubRemoteRepository {
  readonly exists: boolean;
  readonly name: string;
  readonly owner: string;
  readonly url: string;
  readonly bootstrapCommitSha?: string;
  readonly bootstrapMarker?: string;
  readonly defaultBranch?: string;
  readonly description?: string;
  readonly homepage?: string;
  readonly mainCommitSha?: string;
  readonly mainManifest?: RepositoryManifest;
  readonly settings?: GitHubRepositorySettings;
  readonly topics?: readonly string[];
  readonly visibility?: GitHubRepositoryVisibility;
}

interface LocalGitRepository {
  readonly exists: boolean;
  readonly fetchOriginUrls: readonly string[];
  readonly pushOriginUrls: readonly string[];
  readonly root?: string;
}

export interface GitInitialPublicationState {
  readonly headCommitPaths: readonly string[];
  readonly headMatchesAuthorizedFiles: boolean;
  readonly historyCommitCount: number;
  readonly identityConfigured: boolean;
  readonly remoteBranches: Readonly<Record<string, string>>;
  readonly stagedPaths: readonly string[];
  readonly headCommitMessage?: string;
  readonly headCommitSha?: string;
  readonly localBranch?: string;
}

export interface GitHubBootstrap {
  readonly branch: 'ankh-bootstrap';
  readonly commitSha: string;
}

export interface GitHubPublishedSnapshot {
  readonly commitSha: string;
}

export interface GitHubRepositoryGateway {
  assertAuthenticatedAsync(): Promise<void>;
  assertAvailableAsync(): Promise<void>;
  createRepositoryAsync(target: GitHubRepositoryTarget): Promise<void>;
  deleteBootstrapAsync(target: GitHubRepositoryTarget, bootstrap: GitHubBootstrap): Promise<void>;
  getAuthenticatedOwnerAsync(): Promise<string>;
  initializeBootstrapAsync(target: GitHubRepositoryTarget): Promise<GitHubBootstrap>;
  inspectRepositoryAsync(target: GitHubRepositoryTarget): Promise<GitHubRemoteRepository>;
  publishSnapshotAsync(
    target: GitHubRepositoryTarget,
    snapshot: ProjectSnapshot,
    parentCommitSha: string,
  ): Promise<GitHubPublishedSnapshot>;
  setDefaultBranchAsync(target: GitHubRepositoryTarget): Promise<void>;
  verifyPublishedSnapshotAsync(
    target: GitHubRepositoryTarget,
    snapshot: ProjectSnapshot,
    commitSha: string,
  ): Promise<void>;
}

/*** Extend the snapshot gateway with the non-destructive operations used by repository setup. */
export interface GitHubRepositoryReconciliationGateway extends GitHubRepositoryGateway {
  createInitialGitCommitAsync(
    projectPath: string,
    message: string,
    branch: string,
    paths: readonly string[],
  ): Promise<string>;
  initializeLocalRepositoryAsync(projectPath: string): Promise<void>;
  inspectInitialGitPublicationAsync(
    projectPath: string,
    authorizedPaths: readonly string[],
  ): Promise<GitInitialPublicationState>;
  inspectLocalRepositoryAsync(projectPath: string): Promise<LocalGitRepository>;
  pushInitialGitBranchAsync(projectPath: string, branch: string, commitSha: string): Promise<void>;
  reconcileRepositoryMetadataAsync(
    target: GitHubRepositoryTarget,
    desired: {
      readonly description?: string;
      readonly homepage?: string;
      readonly settings?: GitHubRepositorySettings;
      readonly topics?: readonly string[];
    },
  ): Promise<void>;
  setOriginAsync(projectPath: string, url: string): Promise<void>;
}

export interface GitRepositorySynchronizationState {
  readonly hasStagedChanges: boolean;
  readonly worktreeClean: boolean;
  readonly localBranch?: string;
  readonly localCommitSha?: string;
  readonly mergeBaseCommitSha?: string;
  readonly relation?: 'ahead' | 'behind' | 'diverged' | 'equal';
  readonly remoteCommitSha?: string;
}

/*** Isolate native Git checkpoint, push, and fast-forward operations behind an explicit sync boundary. */
export interface GitHubRepositorySynchronizationGateway {
  createGitCheckpointAsync(
    projectPath: string,
    message: string,
    paths: readonly string[],
  ): Promise<string>;
  fastForwardGitBranchAsync(
    projectPath: string,
    branch: string,
    commitSha: string,
  ): Promise<string>;
  inspectGitSynchronizationAsync(
    projectPath: string,
    branch: string,
  ): Promise<GitRepositorySynchronizationState>;
  pushGitCheckpointAsync(projectPath: string, branch: string, commitSha: string): Promise<void>;
}
