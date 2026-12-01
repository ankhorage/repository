import { discoverGitHubRepositoryBranchesAsync } from '../../../providers/github/services/discoverGitHubRepositoryBranchesAsync.js';

/** Run server-authenticated branch discovery and write its serializable result. */
export async function runBranchesCommandAsync(request: {
  readonly argv: readonly string[];
  readonly stderr?: (line: string) => void;
  readonly stdout?: (line: string) => void;
}): Promise<{ readonly exitCode: number }> {
  const [url] = request.argv;
  if (url === undefined || request.argv.length !== 1) return { exitCode: 2 };
  try {
    const result = await discoverGitHubRepositoryBranchesAsync({
      url,
      authentication: 'environment',
    });
    (request.stdout ?? console.log)(JSON.stringify(result));
    return { exitCode: 0 };
  } catch (error) {
    (request.stderr ?? console.error)(
      error instanceof Error ? error.message : 'Repository branch discovery failed.',
    );
    return { exitCode: 1 };
  }
}
