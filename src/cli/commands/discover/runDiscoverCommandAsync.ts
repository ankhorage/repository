import { discoverGitHubRepositoriesAsync } from '../../../providers/github/services/discoverGitHubRepositoriesAsync.js';

/** Run server-authenticated owner or repository discovery and write its serializable result. */
export async function runDiscoverCommandAsync(request: {
  readonly argv: readonly string[];
  readonly stderr?: (line: string) => void;
  readonly stdout?: (line: string) => void;
}): Promise<{ readonly exitCode: number }> {
  const [source] = request.argv;
  if (source === undefined || request.argv.length !== 1) return { exitCode: 2 };
  try {
    const result = await discoverGitHubRepositoriesAsync({ source, authentication: 'environment' });
    (request.stdout ?? console.log)(JSON.stringify(result));
    return { exitCode: 0 };
  } catch (error) {
    (request.stderr ?? console.error)(
      error instanceof Error ? error.message : 'Repository discovery failed.',
    );
    return { exitCode: 1 };
  }
}
