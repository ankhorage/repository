# Public API

## checkpointGitHubRepositoryAsync

Kind: `function`
Module: `src/providers/github/services/checkpointGitHubRepositoryAsync.ts`
Source: `src/providers/github/services/checkpointGitHubRepositoryAsync.ts:9:1`

Create one explicit local checkpoint only from the caller's exact reviewed base revision.

### Signatures

- `(options: GitHubRepositoryCheckpointOptions, dependencies?: { readonly gateway?: GitHubRepositorySynchronizationGateway; }) => Promise<GitHubRepositoryCheckpointResult>`
  - dependencies: `{ readonly gateway?: GitHubRepositorySynchronizationGateway; }` (optional)
  - options: `GitHubRepositoryCheckpointOptions`
  - returns: `Promise<GitHubRepositoryCheckpointResult>`

## connectGitHubRepositoryAsync

Kind: `function`
Module: `src/providers/github/services/connectGitHubRepositoryAsync.ts`
Source: `src/providers/github/services/connectGitHubRepositoryAsync.ts:32:1`

### Signatures

- `(options?: GitHubRepositoryConnectionOptions, dependencies?: GitHubRepositoryConnectionDependencies) => Promise<GitHubRepositoryConnectionResult>`
  - dependencies: `GitHubRepositoryConnectionDependencies` (optional)
  - options: `GitHubRepositoryConnectionOptions` (optional)
  - returns: `Promise<GitHubRepositoryConnectionResult>`

## connectRepositoryAsync

Kind: `function`
Module: `src/connection/services/connectRepositoryAsync.ts`
Source: `src/connection/services/connectRepositoryAsync.ts:71:1`

Connect the app project repository using only the standalone `RepositoryManifest` slice.

### Signatures

- `(options: RepositoryConnectionOptions) => Promise<RepositoryConnectionResult>`
  - options: `RepositoryConnectionOptions`
  - returns: `Promise<RepositoryConnectionResult>`

## discoverGitHubAuthenticatedUserRepositoriesAsync

Kind: `function`
Module: `src/providers/github/services/discoverGitHubAuthenticatedUserRepositoriesAsync.ts`
Source: `src/providers/github/services/discoverGitHubAuthenticatedUserRepositoriesAsync.ts:16:1`

List repositories GitHub makes available to one request-scoped authenticated user.

The result represents the caller's current GitHub access, which can be partial when OAuth scope,
organization approval, SSO, or repository permissions restrict visibility.

Security tests: `discoverGitHubAuthenticatedUserRepositoriesAsync.test.ts#fails closed for malformed public authenticated inventory credentials without network access`

### Signatures

- `(options: GitHubAuthenticatedUserRepositoryInventoryOptions) => Promise<GitHubAuthenticatedUserRepositoryInventoryResult>`
  - options: `GitHubAuthenticatedUserRepositoryInventoryOptions`
  - returns: `Promise<GitHubAuthenticatedUserRepositoryInventoryResult>`

## discoverGitHubRepositoriesAsync

Kind: `function`
Module: `src/providers/github/services/discoverGitHubRepositoriesAsync.ts`
Source: `src/providers/github/services/discoverGitHubRepositoriesAsync.ts:8:1`

### Signatures

- `(options: GitHubRepositoryDiscoveryOptions) => Promise<GitHubRepositoryDiscoveryResult>`
  - options: `GitHubRepositoryDiscoveryOptions`
  - returns: `Promise<GitHubRepositoryDiscoveryResult>`

## discoverGitHubRepositoryBranchesAsync

Kind: `function`
Module: `src/providers/github/services/discoverGitHubRepositoryBranchesAsync.ts`
Source: `src/providers/github/services/discoverGitHubRepositoryBranchesAsync.ts:8:1`

### Signatures

- `(options: GitHubRepositoryBranchDiscoveryOptions) => Promise<GitHubRepositoryBranchDiscoveryResult>`
  - options: `GitHubRepositoryBranchDiscoveryOptions`
  - returns: `Promise<GitHubRepositoryBranchDiscoveryResult>`

## GitHubAuthenticatedUserRepositoryInventoryOptions

Kind: `type`
Module: `src/providers/github/definitions/GitHubAuthenticatedUserRepositoryInventoryOptions.ts`
Source: `src/providers/github/definitions/GitHubAuthenticatedUserRepositoryInventoryOptions.ts:4:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| authentication | property | `GitHubRepositoryUserAuthentication` | yes |  |
| signal | property | `AbortSignal \| undefined` | no |  |

## GitHubAuthenticatedUserRepositoryInventoryResult

Kind: `type`
Module: `src/providers/github/definitions/GitHubAuthenticatedUserRepositoryInventoryResult.ts`
Source: `src/providers/github/definitions/GitHubAuthenticatedUserRepositoryInventoryResult.ts:4:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| repositories | property | `readonly GitHubRepositoryDiscoveryRepository[]` | yes |  |

## GitHubInitialGitPublicationOptions

Kind: `type`
Module: `src/providers/github/definitions/GitHubInitialGitPublicationOptions.ts`
Source: `src/providers/github/definitions/GitHubInitialGitPublicationOptions.ts:2:1`

Describe Devtools-authorized initial files for one native Git publication after reconciliation.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| branch | property | `string` | yes |  |
| commitMessage | property | `string` | yes |  |
| name | property | `string` | yes |  |
| owner | property | `string` | yes |  |
| paths | property | `readonly string[]` | yes |  |
| projectPath | property | `string \| undefined` | no |  |

## GitHubInitialGitPublicationResult

Kind: `type`
Module: `src/providers/github/definitions/GitHubInitialGitPublicationResult.ts`
Source: `src/providers/github/definitions/GitHubInitialGitPublicationResult.ts:2:1`

Report a verified native initial Git publication without exposing local Git identity.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| branch | property | `string` | yes |  |
| commitSha | property | `string` | yes |  |
| repository | property | `{ readonly name: string; readonly owner: string; readonly url: string; }` | yes |  |
| status | property | `"published" \| "recovered"` | yes |  |

## GitHubOwnerType

Kind: `unknown`
Module: `src/providers/github/definitions/GitHubRepositoryDiscoveryResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryDiscoveryResult.ts:1:1`

## GitHubRepositoryAuthentication

Kind: `unknown`
Module: `src/providers/github/definitions/GitHubRepositoryDiscoveryOptions.ts`
Source: `src/providers/github/definitions/GitHubRepositoryDiscoveryOptions.ts:8:1`

## GitHubRepositoryBranchDiscoveryOptions

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryBranchDiscoveryOptions.ts`
Source: `src/providers/github/definitions/GitHubRepositoryBranchDiscoveryOptions.ts:4:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| authentication | property | `GitHubRepositoryAuthentication \| undefined` | no |  |
| signal | property | `AbortSignal \| undefined` | no |  |
| url | property | `string` | yes |  |

## GitHubRepositoryBranchDiscoveryResult

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryBranchDiscoveryResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryBranchDiscoveryResult.ts:8:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| branches | property | `readonly string[]` | yes |  |
| branchOptions | property | `readonly GitHubRepositoryBranchDiscoveryOption[]` | yes |  |
| repository | property | `{ readonly defaultBranch: string; readonly id: string; readonly name: string; readonly owner: string; readonly url: string; }` | yes |  |

## GitHubRepositoryCheckpointOptions

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryCheckpointOptions.ts`
Source: `src/providers/github/definitions/GitHubRepositoryCheckpointOptions.ts:2:1`

Describe one explicitly reviewed, allowlisted local checkpoint based on an exact current revision.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| branch | property | `string` | yes |  |
| commitMessage | property | `string` | yes |  |
| expectedBaseCommitSha | property | `string` | yes |  |
| paths | property | `readonly string[]` | yes |  |
| projectPath | property | `string \| undefined` | no |  |

## GitHubRepositoryCheckpointResult

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryCheckpointResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryCheckpointResult.ts:2:1`

Report the immutable local checkpoint created from one expected base revision.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| baseCommitSha | property | `string` | yes |  |
| branch | property | `string` | yes |  |
| commitSha | property | `string` | yes |  |

## GitHubRepositoryConnectionFailure

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryConnectionResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryConnectionResult.ts:18:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| code | property | `string` | yes |  |
| message | property | `string` | yes |  |
| repository | property | `GitHubRepositoryConnectionIdentity \| undefined` | no |  |
| stage | property | `string` | yes |  |
| status | property | `GitHubRepositoryConnectionFailureKind` | yes |  |

## GitHubRepositoryConnectionOptions

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryConnectionOptions.ts`
Source: `src/providers/github/definitions/GitHubRepositoryConnectionOptions.ts:3:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| name | property | `string \| undefined` | no |  |
| owner | property | `string \| undefined` | no |  |
| projectPath | property | `string \| undefined` | no |  |
| visibility | property | `GitHubRepositoryVisibility \| undefined` | no |  |

## GitHubRepositoryConnectionResult

Kind: `unknown`
Module: `src/providers/github/definitions/GitHubRepositoryConnectionResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryConnectionResult.ts:26:1`

## GitHubRepositoryConnectionStatus

Kind: `unknown`
Module: `src/providers/github/definitions/GitHubRepositoryConnectionResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryConnectionResult.ts:1:1`

## GitHubRepositoryDiscoveryError

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryDiscoveryResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryDiscoveryResult.ts:39:1`

## GitHubRepositoryDiscoveryErrorCode

Kind: `unknown`
Module: `src/providers/github/definitions/GitHubRepositoryDiscoveryResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryDiscoveryResult.ts:28:1`

## GitHubRepositoryDiscoveryOptions

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryDiscoveryOptions.ts`
Source: `src/providers/github/definitions/GitHubRepositoryDiscoveryOptions.ts:12:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| authentication | property | `GitHubRepositoryAuthentication \| undefined` | no |  |
| signal | property | `AbortSignal \| undefined` | no |  |
| source | property | `string` | yes |  |

## GitHubRepositoryDiscoveryRepository

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryDiscoveryResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryDiscoveryResult.ts:3:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| id | property | `string` | yes |  |
| name | property | `string` | yes |  |
| owner | property | `string` | yes |  |
| url | property | `string` | yes |  |
| visibility | property | `GitHubRepositoryVisibility` | yes |  |

## GitHubRepositoryDiscoveryResult

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryDiscoveryResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryDiscoveryResult.ts:17:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| owner | property | `{ readonly login: string; readonly type: GitHubOwnerType; readonly url: string; }` | yes |  |
| repositories | property | `readonly GitHubRepositoryDiscoveryRepository[]` | yes |  |
| repositoryOptions | property | `readonly GitHubRepositoryDiscoveryOption[]` | yes |  |
| selectedRepository | property | `GitHubRepositoryDiscoveryRepository \| undefined` | no |  |

## GitHubRepositoryMaterializationDiagnostic

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryMaterializationResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryMaterializationResult.ts:14:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| code | property | `"symlink-skipped"` | yes |  |
| message | property | `string` | yes |  |
| path | property | `string` | yes |  |
| severity | property | `"warning"` | yes |  |

## GitHubRepositoryMaterializationOptions

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryMaterializationOptions.ts`
Source: `src/providers/github/definitions/GitHubRepositoryMaterializationOptions.ts:3:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| authentication | property | `GitHubRepositoryAuthentication \| undefined` | no |  |
| destinationPath | property | `string \| undefined` | no |  |
| ref | property | `string \| undefined` | no |  |
| signal | property | `AbortSignal \| undefined` | no |  |
| url | property | `string` | yes |  |

## GitHubRepositoryMaterializationResult

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryMaterializationResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryMaterializationResult.ts:1:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| cleanupAsync | property | `() => Promise<void>` | yes |  |
| diagnostics | property | `readonly GitHubRepositoryMaterializationDiagnostic[]` | yes |  |
| repository | property | `{ readonly defaultBranch: string; readonly name: string; readonly owner: string; readonly url: string; }` | yes |  |
| revision | property | `string` | yes |  |
| rootPath | property | `string` | yes |  |

## GitHubRepositoryPullOptions

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryPullOptions.ts`
Source: `src/providers/github/definitions/GitHubRepositoryPullOptions.ts:2:1`

Describe a controlled fast-forward pull from an approved incoming commit without merge conflict resolution.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| branch | property | `string` | yes |  |
| expectedLocalCommitSha | property | `string` | yes |  |
| expectedRemoteCommitSha | property | `string` | yes |  |
| expectedSharedBaseCommitSha | property | `string` | yes |  |
| projectPath | property | `string \| undefined` | no |  |

## GitHubRepositoryPullResult

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryPullResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryPullResult.ts:2:1`

Report whether a controlled pull fast-forwarded the local branch or found it already current.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| branch | property | `string` | yes |  |
| commitSha | property | `string` | yes |  |
| status | property | `"fast-forwarded" \| "up-to-date"` | yes |  |

## GitHubRepositoryPushOptions

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryPushOptions.ts`
Source: `src/providers/github/definitions/GitHubRepositoryPushOptions.ts:2:1`

Describe a non-force push of one locally reviewed checkpoint against the expected remote base.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| branch | property | `string` | yes |  |
| expectedLocalCommitSha | property | `string` | yes |  |
| expectedRemoteCommitSha | property | `string` | yes |  |
| projectPath | property | `string \| undefined` | no |  |

## GitHubRepositoryPushResult

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryPushResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryPushResult.ts:2:1`

Report the exact remote revision confirmed after a non-force checkpoint push.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| branch | property | `string` | yes |  |
| commitSha | property | `string` | yes |  |

## GitHubRepositoryReconciliationOptions

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryReconciliationOptions.ts`
Source: `src/providers/github/definitions/GitHubRepositoryReconciliationOptions.ts:11:1`

Describe a local Git project and the explicitly requested GitHub repository state.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| description | property | `string \| undefined` | no |  |
| homepage | property | `string \| undefined` | no |  |
| name | property | `string` | yes |  |
| owner | property | `string` | yes |  |
| projectPath | property | `string \| undefined` | no |  |
| settings | property | `GitHubRepositorySettings \| undefined` | no |  |
| topics | property | `readonly string[] \| undefined` | no |  |
| visibility | property | `GitHubRepositoryVisibility \| undefined` | no |  |

## GitHubRepositoryReconciliationResult

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryReconciliationResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryReconciliationResult.ts:2:1`

Report the safe local and remote reconciliation outcome without exposing credentials.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| initializedLocalGit | property | `boolean` | yes |  |
| repository | property | `{ readonly defaultBranch: string; readonly name: string; readonly owner: string; readonly url: string; }` | yes |  |
| status | property | `"adopted" \| "created" \| "reconciled"` | yes |  |

## GitHubRepositoryRevisionResolutionOptions

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryRevisionResolutionOptions.ts`
Source: `src/providers/github/definitions/GitHubRepositoryRevisionResolutionOptions.ts:4:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| authentication | property | `GitHubRepositoryAuthentication \| undefined` | no |  |
| signal | property | `AbortSignal \| undefined` | no |  |
| url | property | `string` | yes |  |

## GitHubRepositoryRevisionResolutionResult

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryRevisionResolutionResult.ts`
Source: `src/providers/github/definitions/GitHubRepositoryRevisionResolutionResult.ts:2:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| repository | property | `{ readonly defaultBranch: string; readonly id: string; readonly name: string; readonly owner: string; readonly url: string; }` | yes |  |
| revision | property | `{ readonly commitSha: string; readonly ref: string; }` | yes |  |

## GitHubRepositorySettings

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryReconciliationOptions.ts`
Source: `src/providers/github/definitions/GitHubRepositoryReconciliationOptions.ts:4:1`

Explicit GitHub repository properties that Repository may reconcile without changing identity.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| hasIssues | property | `boolean \| undefined` | no |  |
| hasProjects | property | `boolean \| undefined` | no |  |
| hasWiki | property | `boolean \| undefined` | no |  |

## GitHubRepositoryUserAuthentication

Kind: `type`
Module: `src/providers/github/definitions/GitHubRepositoryDiscoveryOptions.ts`
Source: `src/providers/github/definitions/GitHubRepositoryDiscoveryOptions.ts:2:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| accessToken | property | `string` | yes |  |
| kind | property | `"user"` | yes |  |

## GitHubRepositoryVisibility

Kind: `unknown`
Module: `src/providers/github/definitions/GitHubRepositoryVisibility.ts`
Source: `src/providers/github/definitions/GitHubRepositoryVisibility.ts:1:1`

## materializeGitHubRepositoryAsync

Kind: `function`
Module: `src/providers/github/services/materializeGitHubRepositoryAsync.ts`
Source: `src/providers/github/services/materializeGitHubRepositoryAsync.ts:8:1`

Materialize one GitHub repository URL into an isolated local filesystem snapshot.

### Signatures

- `(options: GitHubRepositoryMaterializationOptions) => Promise<GitHubRepositoryMaterializationResult>`
  - options: `GitHubRepositoryMaterializationOptions`
  - returns: `Promise<GitHubRepositoryMaterializationResult>`

## publishInitialGitRepositoryAsync

Kind: `function`
Module: `src/providers/github/services/publishInitialGitRepositoryAsync.ts`
Source: `src/providers/github/services/publishInitialGitRepositoryAsync.ts:14:1`

Commit, push, and verify Devtools-authorized initial content after canonical repository reconciliation.

### Signatures

- `(options: GitHubInitialGitPublicationOptions, dependencies?: { readonly gateway?: GitHubRepositoryReconciliationGateway; }) => Promise<GitHubInitialGitPublicationResult>`
  - dependencies: `{ readonly gateway?: GitHubRepositoryReconciliationGateway; }` (optional)
  - options: `GitHubInitialGitPublicationOptions`
  - returns: `Promise<GitHubInitialGitPublicationResult>`

## pullGitHubRepositoryAsync

Kind: `function`
Module: `src/providers/github/services/pullGitHubRepositoryAsync.ts`
Source: `src/providers/github/services/pullGitHubRepositoryAsync.ts:9:1`

Fast-forward a clean branch only to the reviewed inbound commit sharing the expected base.

### Signatures

- `(options: GitHubRepositoryPullOptions, dependencies?: { readonly gateway?: GitHubRepositorySynchronizationGateway; }) => Promise<GitHubRepositoryPullResult>`
  - dependencies: `{ readonly gateway?: GitHubRepositorySynchronizationGateway; }` (optional)
  - options: `GitHubRepositoryPullOptions`
  - returns: `Promise<GitHubRepositoryPullResult>`

## pushGitHubRepositoryCheckpointAsync

Kind: `function`
Module: `src/providers/github/services/pushGitHubRepositoryCheckpointAsync.ts`
Source: `src/providers/github/services/pushGitHubRepositoryCheckpointAsync.ts:9:1`

Push one reviewed checkpoint only when the known remote base remains unchanged.

### Signatures

- `(options: GitHubRepositoryPushOptions, dependencies?: { readonly gateway?: GitHubRepositorySynchronizationGateway; }) => Promise<GitHubRepositoryPushResult>`
  - dependencies: `{ readonly gateway?: GitHubRepositorySynchronizationGateway; }` (optional)
  - options: `GitHubRepositoryPushOptions`
  - returns: `Promise<GitHubRepositoryPushResult>`

## reconcileGitHubRepositoryAsync

Kind: `function`
Module: `src/providers/github/services/reconcileGitHubRepositoryAsync.ts`
Source: `src/providers/github/services/reconcileGitHubRepositoryAsync.ts:13:1`

Create or adopt a GitHub repository and reconcile only explicitly requested local and remote state.

### Signatures

- `(options: GitHubRepositoryReconciliationOptions, dependencies?: { readonly gateway?: GitHubRepositoryReconciliationGateway; }) => Promise<GitHubRepositoryReconciliationResult>`
  - dependencies: `{ readonly gateway?: GitHubRepositoryReconciliationGateway; }` (optional)
  - options: `GitHubRepositoryReconciliationOptions`
  - returns: `Promise<GitHubRepositoryReconciliationResult>`

## REPOSITORY_PACKAGE_METADATA

Kind: `value`
Module: `src/metadata/index.ts`
Source: `src/metadata/index.ts:3:14`

## RepositoryConnectionFailure

Kind: `type`
Module: `src/connection/definitions/RepositoryConnectionResult.ts`
Source: `src/connection/definitions/RepositoryConnectionResult.ts:11:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| code | property | `string` | yes |  |
| message | property | `string` | yes |  |
| repository | property | `RepositoryManifest \| undefined` | no |  |
| stage | property | `string` | yes |  |
| status | property | `"conflict" \| "recoverable-failure"` | yes |  |

## RepositoryConnectionOptions

Kind: `type`
Module: `src/connection/definitions/RepositoryConnectionOptions.ts`
Source: `src/connection/definitions/RepositoryConnectionOptions.ts:5:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| projectPath | property | `string \| undefined` | no |  |
| repository | property | `RepositoryManifest` | yes |  |
| visibility | property | `RepositoryVisibility \| undefined` | no |  |

## RepositoryConnectionResult

Kind: `unknown`
Module: `src/connection/definitions/RepositoryConnectionResult.ts`
Source: `src/connection/definitions/RepositoryConnectionResult.ts:19:1`

## RepositoryConnectionStatus

Kind: `unknown`
Module: `src/connection/definitions/RepositoryConnectionResult.ts`
Source: `src/connection/definitions/RepositoryConnectionResult.ts:3:1`

## RepositoryVisibility

Kind: `unknown`
Module: `src/connection/definitions/RepositoryConnectionOptions.ts`
Source: `src/connection/definitions/RepositoryConnectionOptions.ts:3:1`

## resolveGitHubRepositoryRevisionAsync

Kind: `function`
Module: `src/providers/github/services/resolveGitHubRepositoryRevisionAsync.ts`
Source: `src/providers/github/services/resolveGitHubRepositoryRevisionAsync.ts:8:1`

### Signatures

- `(options: GitHubRepositoryRevisionResolutionOptions) => Promise<GitHubRepositoryRevisionResolutionResult>`
  - options: `GitHubRepositoryRevisionResolutionOptions`
  - returns: `Promise<GitHubRepositoryRevisionResolutionResult>`
