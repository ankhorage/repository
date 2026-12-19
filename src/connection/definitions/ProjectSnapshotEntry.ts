type ProjectSnapshotEntryMode = '100644' | '100755';
type ProjectSnapshotEntryEncoding = 'base64' | 'utf-8';

export interface ProjectSnapshotEntry {
  readonly content: string;
  readonly encoding: ProjectSnapshotEntryEncoding;
  readonly mode: ProjectSnapshotEntryMode;
  readonly path: string;
}
