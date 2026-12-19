import { spawn } from 'node:child_process';

import { sanitizeGhError } from './ghCliJson.js';

/*** Run one local Git command without shell interpolation or interactive input. */
export function runGitAsync(
  projectPath: string,
  args: readonly string[],
): Promise<{ readonly stderr: string; readonly stdout: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn('git', ['-C', projectPath, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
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
        reject(new Error(`git command failed (${code ?? 'unknown'}): ${sanitizeGhError(stderr)}`));
      }
    });
  });
}
