import type { AnkhCommandContext } from '@ankhorage/ankh';

import { discoverGitHubRepositoryBranchesAsync } from '../../../providers/github/services/discoverGitHubRepositoryBranchesAsync.js';
import { resolveHostGitHubAuthentication } from '../../utils/resolveHostGitHubAuthentication.js';

/*** Run branch discovery with the host request's authorization and write its serializable result. */
export async function runBranchesCommandAsync(request: {
  readonly argv: readonly string[];
  readonly context: Pick<AnkhCommandContext, 'env' | 'writeStderr' | 'writeStdout'>;
}): Promise<{ readonly exitCode: number }> {
  const [url] = request.argv;
  if (url === undefined || request.argv.length !== 1) return { exitCode: 2 };
  try {
    const result = await discoverGitHubRepositoryBranchesAsync({
      url,
      authentication: resolveHostGitHubAuthentication(request.context.env),
    });
    request.context.writeStdout(`${JSON.stringify(result)}\n`);
    return { exitCode: 0 };
  } catch (error) {
    request.context.writeStderr(
      `${error instanceof Error ? error.message : 'Repository branch discovery failed.'}\n`,
    );
    return { exitCode: 1 };
  }
}
