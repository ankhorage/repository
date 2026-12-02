import type { RepositoryManifest } from '@ankhorage/contracts/repository';

import type { GhRunner } from './createGhCliRepositoryGateway.js';
import { isRecord, tryGhJsonAsync } from './ghCliJson.js';

/*** Read the optional Repository manifest from one exact GitHub revision. */
export async function readGitHubRepositoryManifestAsync(
  runner: GhRunner,
  prefix: string,
  ref: string,
): Promise<RepositoryManifest | undefined> {
  const value = await tryGhJsonAsync(runner, [
    'api',
    `${prefix}/contents/.ankhorage/repository.json?ref=${ref}`,
  ]);
  if (!isRecord(value) || typeof value.content !== 'string') return undefined;
  try {
    return JSON.parse(
      Buffer.from(value.content.replaceAll('\n', ''), 'base64').toString('utf8'),
    ) as RepositoryManifest;
  } catch {
    return undefined;
  }
}

/*** Read an optional text file from one exact GitHub revision. */
export async function readGitHubRepositoryTextAsync(
  runner: GhRunner,
  prefix: string,
  path: string,
  ref: string,
): Promise<string | undefined> {
  const value = await tryGhJsonAsync(runner, ['api', `${prefix}/contents/${path}?ref=${ref}`]);
  if (!isRecord(value) || typeof value.content !== 'string') return undefined;
  return Buffer.from(value.content.replaceAll('\n', ''), 'base64').toString('utf8');
}
