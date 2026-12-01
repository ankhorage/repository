import type { AnkhCommandContext } from '@ankhorage/ankh';

import { discoverGitHubRepositoriesAsync } from '../../../providers/github/services/discoverGitHubRepositoriesAsync.js';
import { resolveHostGitHubAuthentication } from '../../utils/resolveHostGitHubAuthentication.js';

/*** Run owner or repository discovery with the host request's authorization and write its serializable result. */
export async function runDiscoverCommandAsync(request: {
  readonly argv: readonly string[];
  readonly context: Pick<AnkhCommandContext, 'env' | 'writeStderr' | 'writeStdout'>;
}): Promise<{ readonly exitCode: number }> {
  const [source] = request.argv;
  if (source === undefined || request.argv.length !== 1) return { exitCode: 2 };
  try {
    const result = await discoverGitHubRepositoriesAsync({
      source,
      authentication: resolveHostGitHubAuthentication(request.context.env),
    });
    request.context.writeStdout(`${JSON.stringify(result)}\n`);
    return { exitCode: 0 };
  } catch (error) {
    request.context.writeStderr(
      `${error instanceof Error ? error.message : 'Repository discovery failed.'}\n`,
    );
    return { exitCode: 1 };
  }
}
