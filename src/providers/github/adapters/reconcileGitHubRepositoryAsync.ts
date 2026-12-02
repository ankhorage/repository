import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

import type { GitHubRepositoryTarget } from '../ports/GitHubRepositoryGateway.js';
import type { GhResult, GhRunner } from './createGhCliRepositoryGateway.js';
import { sanitizeGhError } from './ghCliJson.js';

type GitRunner = (projectPath: string, args: readonly string[]) => Promise<GhResult>;

/*** Inspect local Git initialization and the optional origin without provider mutation. */
export async function inspectLocalGitRepositoryAsync(
  projectPath: string,
  gitRunner: GitRunner = runGitAsync,
): Promise<{
  readonly exists: boolean;
  readonly root?: string;
  readonly fetchOriginUrls: readonly string[];
  readonly pushOriginUrls: readonly string[];
}> {
  const root = await readGitRootAsync(projectPath, gitRunner);
  if (root === undefined) return { exists: false, fetchOriginUrls: [], pushOriginUrls: [] };
  const fetchOriginUrls = await readOptionalGitValuesAsync(projectPath, gitRunner, [
    'remote',
    'get-url',
    '--all',
    'origin',
  ]);
  const pushOriginUrls = await readOptionalGitValuesAsync(projectPath, gitRunner, [
    'remote',
    'get-url',
    '--push',
    '--all',
    'origin',
  ]);
  return {
    exists: true,
    root,
    fetchOriginUrls,
    pushOriginUrls,
  };
}

/*** Initialize local Git only when reconciliation has already cleared every identity conflict. */
export async function initializeLocalGitRepositoryAsync(projectPath: string): Promise<void> {
  await runGitAsync(projectPath, ['init']);
}

/*** Add the sole canonical GitHub origin without rewriting a pre-existing remote. */
export async function setLocalGitOriginAsync(projectPath: string, url: string): Promise<void> {
  await runGitAsync(projectPath, ['remote', 'add', 'origin', url]);
}

/*** Reconcile only requested repository metadata and preserve every other GitHub setting. */
export async function reconcileGitHubRepositoryMetadataAsync(
  runner: GhRunner,
  target: GitHubRepositoryTarget,
  desired: {
    readonly description?: string;
    readonly homepage?: string;
    readonly topics?: readonly string[];
    readonly settings?: {
      readonly hasIssues?: boolean;
      readonly hasProjects?: boolean;
      readonly hasWiki?: boolean;
    };
  },
): Promise<void> {
  const prefix = `repos/${target.owner}/${target.name}`;
  const { settings } = desired;
  const metadata = {
    ...(desired.description === undefined ? {} : { description: desired.description }),
    ...(desired.homepage === undefined ? {} : { homepage: desired.homepage }),
    ...(settings?.hasIssues === undefined ? {} : { has_issues: settings.hasIssues }),
    ...(settings?.hasProjects === undefined ? {} : { has_projects: settings.hasProjects }),
    ...(settings?.hasWiki === undefined ? {} : { has_wiki: settings.hasWiki }),
  };
  if (Object.keys(metadata).length > 0) {
    await runner.runAsync(
      ['api', prefix, '--method', 'PATCH', '--input', '-'],
      JSON.stringify(metadata),
    );
  }
  if (desired.topics !== undefined) {
    await runner.runAsync(
      ['api', `${prefix}/topics`, '--method', 'PUT', '--input', '-'],
      JSON.stringify({ names: [...desired.topics] }),
    );
  }
}

/*** Run one local Git command without shell interpolation. */
function runGitAsync(projectPath: string, args: readonly string[]): Promise<GhResult> {
  return runProcessAsync('git', ['-C', projectPath, ...args]);
}

/*** Resolve the exact Git root and reject inspection failures that are not an absent repository. */
async function readGitRootAsync(
  projectPath: string,
  gitRunner: GitRunner,
): Promise<string | undefined> {
  try {
    const result = await gitRunner(projectPath, ['rev-parse', '--show-toplevel']);
    return resolve(result.stdout.trim());
  } catch (error) {
    if (error instanceof Error && error.message.includes('not a git repository')) return undefined;
    throw error;
  }
}

/*** Read an optional origin endpoint while preserving unexpected Git inspection failures. */
async function readOptionalGitValuesAsync(
  projectPath: string,
  gitRunner: GitRunner,
  args: readonly string[],
): Promise<readonly string[]> {
  try {
    return (await gitRunner(projectPath, args)).stdout
      .split('\n')
      .map((value) => value.trim())
      .filter((value) => value.length > 0);
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes('No such remote')) throw error;
    return [];
  }
}

/*** Execute a local process with no shell and no interactive input. */
function runProcessAsync(command: string, args: readonly string[]): Promise<GhResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.once('error', reject);
    child.once('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(
          new Error(`${command} command failed (${code ?? 'unknown'}): ${sanitizeGhError(stderr)}`),
        );
      }
    });
  });
}
