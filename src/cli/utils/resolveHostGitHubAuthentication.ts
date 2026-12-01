import type { GitHubRepositoryAuthentication } from '../../providers/github/definitions/GitHubRepositoryDiscoveryOptions.js';

/*** Derive explicit GitHub authentication from one host request's environment, defaulting to anonymous access. */
export function resolveHostGitHubAuthentication(
  env: Readonly<Record<string, string | undefined>>,
): GitHubRepositoryAuthentication {
  const ghToken = env.GH_TOKEN?.trim();
  const githubToken = env.GITHUB_TOKEN?.trim();
  const accessToken = ghToken !== undefined && ghToken !== '' ? ghToken : githubToken;
  return accessToken === undefined || accessToken === ''
    ? 'anonymous'
    : { kind: 'user', accessToken };
}
