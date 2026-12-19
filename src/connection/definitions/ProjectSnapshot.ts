import type { RepositoryManifest } from '@ankhorage/contracts/repository';

import type { ProjectSnapshotEntry } from './ProjectSnapshotEntry.js';

export interface ProjectSnapshot {
  readonly entries: readonly ProjectSnapshotEntry[];
  readonly projectPath: string;
  readonly repository: RepositoryManifest;
}
