import { spawn } from 'node:child_process';

import type { GitHubRepositoryTarget } from '../ports/GitHubRepositoryGateway.js';
import type { GhResult, GhRunner } from './createGhCliRepositoryGateway.js';
import { sanitizeGhError } from './ghCliJson.js';

/*** Inspect local Git initialization and the optional origin without provider mutation. */
export async function inspectLocalGitRepositoryAsync(
  projectPath: string,
): Promise<{ readonly exists: boolean; readonly originUrl?: string }> {
  const initialized = await tryRunGitAsync(projectPath, ['rev-parse', '--is-inside-work-tree']);
  if (initialized?.stdout.trim() !== 'true') return { exists: false };
  const origin = await tryRunGitAsync(projectPath, ['remote', 'get-url', 'origin']);
  return origin === undefined
    ? { exists: true }
    : { exists: true, originUrl: origin.stdout.trim() };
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

/*** Treat non-Git and missing-origin results as read-only absence during inspection. */
async function tryRunGitAsync(
  projectPath: string,
  args: readonly string[],
): Promise<GhResult | undefined> {
  try {
    return await runGitAsync(projectPath, args);
  } catch {
    return undefined;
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
