import { GitHubRepositoryDiscoveryError } from '../definitions/GitHubRepositoryDiscoveryResult.js';
import type {
  GitHubAuthenticatedUserRepositoryInventoryGateway,
  GitHubDiscoveredRepository,
  GitHubRepositoryBranchDiscoveryGateway,
  GitHubRepositoryDiscoveryGateway,
  GitHubRepositoryOwner,
} from '../ports/GitHubRepositoryDiscoveryGateway.js';

type RequestJsonResponseAsync = (
  url: string,
  subject: string,
  signal: AbortSignal | undefined,
) => Promise<{ readonly value: unknown; readonly link: string | null }>;

const API_ORIGIN = 'https://api.github.com';
const MAX_REPOSITORY_PAGES = 1_000;
const MAX_BRANCH_PAGES = 1_000;
const AUTHENTICATED_INVENTORY_FILTERS = {
  affiliation: 'owner,collaborator,organization_member',
  per_page: '100',
  visibility: 'all',
} as const;

/** Create the discovery adapter from the shared GitHub HTTP requester. */
export function createGitHubHttpRepositoryDiscoveryGateway(
  requestJsonResponseAsync: RequestJsonResponseAsync,
): GitHubRepositoryDiscoveryGateway &
  GitHubAuthenticatedUserRepositoryInventoryGateway &
  GitHubRepositoryBranchDiscoveryGateway {
  return {
    resolveOwnerAsync: (owner, signal) =>
      resolveOwnerAsync(requestJsonResponseAsync, owner, signal),
    listOwnerRepositoriesAsync: (owner, signal) =>
      listOwnerRepositoriesAsync(requestJsonResponseAsync, owner, signal),
    listAuthenticatedUserRepositoriesAsync: (signal) =>
      listAuthenticatedUserRepositoriesAsync(requestJsonResponseAsync, signal),
    listRepositoryBranchesAsync: (target, signal) =>
      listRepositoryBranchesAsync(requestJsonResponseAsync, target, signal),
  };
}

/** Read every visible branch name from GitHub's repository branch endpoint. */
async function listRepositoryBranchesAsync(
  requestJsonResponseAsync: RequestJsonResponseAsync,
  target: { readonly owner: string; readonly name: string },
  signal: AbortSignal | undefined,
): Promise<readonly string[]> {
  let nextUrl: string | undefined =
    `${API_ORIGIN}/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.name)}/branches?per_page=100`;
  let previousPage = 1;
  const branches = new Set<string>();
  const visitedUrls = new Set<string>();
  const path = `/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.name)}/branches`;
  while (nextUrl !== undefined && visitedUrls.size < MAX_BRANCH_PAGES) {
    if (visitedUrls.has(nextUrl)) {
      throw new GitHubRepositoryDiscoveryError(
        'api-failure',
        'GitHub returned a repeated branch pagination URL.',
      );
    }
    visitedUrls.add(nextUrl);
    const page = await requestJsonResponseAsync(nextUrl, 'branch list', signal);
    if (!Array.isArray(page.value)) {
      throw new GitHubRepositoryDiscoveryError(
        'api-failure',
        'GitHub returned an invalid branch list.',
      );
    }
    for (const value of page.value) branches.add(parseBranchName(value));
    nextUrl = nextPageUrl(page.link, { path, filters: { per_page: '100' } }, previousPage);
    if (nextUrl !== undefined) previousPage = pageNumber(new URL(nextUrl));
  }
  if (nextUrl !== undefined) {
    throw new GitHubRepositoryDiscoveryError(
      'api-failure',
      'GitHub branch pagination exceeded the supported limit.',
    );
  }
  return [...branches].sort((left, right) => left.localeCompare(right));
}

/** Resolve a login through GitHub rather than inferring whether it names a user or organization. */
async function resolveOwnerAsync(
  requestJsonResponseAsync: RequestJsonResponseAsync,
  owner: string,
  signal: AbortSignal | undefined,
): Promise<GitHubRepositoryOwner> {
  const { value } = await requestJsonResponseAsync(
    `${API_ORIGIN}/users/${encodeURIComponent(owner)}`,
    'owner',
    signal,
  );
  const record = requireRecord(value, 'owner');
  const type = requireString(record.type, 'owner type');
  if (type !== 'User' && type !== 'Organization') {
    throw new GitHubRepositoryDiscoveryError(
      'api-failure',
      'GitHub returned an unsupported owner type.',
    );
  }
  return {
    id: String(requirePositiveSafeInteger(record.id, 'owner ID')),
    login: requireString(record.login, 'owner login'),
    type: type === 'Organization' ? 'organization' : 'user',
    url: requireString(record.html_url, 'owner URL'),
  };
}

/** Read every page of repositories visible through GitHub's owner listing endpoints. */
async function listOwnerRepositoriesAsync(
  requestJsonResponseAsync: RequestJsonResponseAsync,
  owner: GitHubRepositoryOwner,
  signal: AbortSignal | undefined,
): Promise<readonly GitHubDiscoveredRepository[]> {
  const route = owner.type === 'organization' ? 'orgs' : 'users';
  return listRepositoriesAsync(
    requestJsonResponseAsync,
    `${API_ORIGIN}/${route}/${encodeURIComponent(owner.login)}/repos?per_page=100&type=all&sort=full_name&direction=asc`,
    {
      path: `/${route}/${encodeURIComponent(owner.login)}/repos`,
      organizationPath:
        owner.type === 'organization' ? `/organizations/${owner.id}/repos` : undefined,
    },
    signal,
  );
}

/** Read every accessible repository page for the current authenticated GitHub user. */
async function listAuthenticatedUserRepositoriesAsync(
  requestJsonResponseAsync: RequestJsonResponseAsync,
  signal: AbortSignal | undefined,
): Promise<readonly GitHubDiscoveredRepository[]> {
  return listRepositoriesAsync(
    requestJsonResponseAsync,
    `${API_ORIGIN}/user/repos?visibility=all&affiliation=owner,collaborator,organization_member&per_page=100`,
    { path: '/user/repos', filters: AUTHENTICATED_INVENTORY_FILTERS },
    signal,
  );
}

/** Read, validate, deduplicate, and deterministically order one bounded GitHub repository listing. */
async function listRepositoriesAsync(
  requestJsonResponseAsync: RequestJsonResponseAsync,
  initialUrl: string,
  pagination: RepositoryPagination,
  signal: AbortSignal | undefined,
): Promise<readonly GitHubDiscoveredRepository[]> {
  let nextUrl: string | undefined = initialUrl;
  let previousPage = 1;
  const repositories = new Map<string, GitHubDiscoveredRepository>();
  const visitedUrls = new Set<string>();
  while (nextUrl !== undefined && visitedUrls.size < MAX_REPOSITORY_PAGES) {
    if (visitedUrls.has(nextUrl)) {
      throw new GitHubRepositoryDiscoveryError(
        'api-failure',
        'GitHub returned a repeated repository pagination URL.',
      );
    }
    visitedUrls.add(nextUrl);
    const page = await requestJsonResponseAsync(nextUrl, 'repository list', signal);
    if (!Array.isArray(page.value)) {
      throw new GitHubRepositoryDiscoveryError(
        'api-failure',
        'GitHub returned an invalid repository list.',
      );
    }
    for (const value of page.value) {
      const repository = parseDiscoveredRepository(value);
      repositories.set(repository.id, repository);
    }
    nextUrl = nextPageUrl(page.link, pagination, previousPage);
    if (nextUrl !== undefined) previousPage = pageNumber(new URL(nextUrl));
  }
  if (nextUrl !== undefined) {
    throw new GitHubRepositoryDiscoveryError(
      'api-failure',
      'GitHub repository pagination exceeded the supported limit.',
    );
  }
  return [...repositories.values()].sort(compareRepositories);
}

/** Parse one listed repository without exposing API-only response data to callers. */
function parseDiscoveredRepository(value: unknown): GitHubDiscoveredRepository {
  const record = requireRecord(value, 'repository');
  const owner = requireRecord(record.owner, 'repository owner');
  return {
    id: String(requirePositiveSafeInteger(record.id, 'repository ID')),
    name: requireString(record.name, 'repository name'),
    owner: requireString(owner.login, 'repository owner login'),
    url: requireString(record.html_url, 'repository URL'),
    visibility: parseRepositoryVisibility(record),
  };
}

/** Parse one credential-free branch identity from GitHub's branch response. */
function parseBranchName(value: unknown): string {
  return requireString(requireRecord(value, 'branch').name, 'branch name');
}

/** Select the next GitHub pagination target while rejecting an unexpected cross-origin link. */
function nextPageUrl(
  link: string | null,
  pagination: RepositoryPagination,
  previousPage: number,
): string | undefined {
  if (!link) return undefined;
  const match = /<([^>]+)>;\s*rel="next"/u.exec(link);
  if (!match?.[1]) return undefined;
  const url = new URL(match[1]);
  if (
    url.origin !== API_ORIGIN ||
    (url.pathname !== pagination.path && url.pathname !== pagination.organizationPath) ||
    !hasExpectedPaginationFilters(url, pagination.filters) ||
    pageNumber(url) <= previousPage
  ) {
    throw new GitHubRepositoryDiscoveryError(
      'api-failure',
      'GitHub returned an invalid pagination URL.',
    );
  }
  return url.href;
}

/*** Validate all invariant inventory filters before following a provider-controlled next URL. */
function hasExpectedPaginationFilters(
  url: URL,
  filters: Readonly<Record<string, string>> | undefined,
): boolean {
  if (filters === undefined) return pageNumber(url) > 0;
  const expectedKeys = new Set([...Object.keys(filters), 'page']);
  return (
    [...url.searchParams.keys()].every((key) => expectedKeys.has(key)) &&
    Object.entries(filters).every(
      ([key, value]) =>
        url.searchParams.getAll(key).length === 1 && url.searchParams.get(key) === value,
    ) &&
    url.searchParams.getAll('page').length === 1 &&
    pageNumber(url) > 0
  );
}

/*** Read a positive, unambiguous page number from a provider pagination URL. */
function pageNumber(url: URL): number {
  const page = url.searchParams.get('page');
  return page !== null && /^[1-9]\d*$/u.test(page) ? Number(page) : 0;
}

interface RepositoryPagination {
  readonly path: string;
  readonly organizationPath?: string;
  readonly filters?: Readonly<Record<string, string>>;
}

/*** Require a positive GitHub numeric resource identifier before trusting its canonical path. */
function requirePositiveSafeInteger(value: unknown, subject: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    throw new GitHubRepositoryDiscoveryError(
      'api-failure',
      `GitHub returned an invalid ${subject}.`,
    );
  }
  return value;
}

/** Map GitHub's documented repository visibility fields without misclassifying internal repositories. */
function parseRepositoryVisibility(
  repository: Record<string, unknown>,
): GitHubDiscoveredRepository['visibility'] {
  if (repository.visibility === 'internal') return 'internal';
  if (repository.private === true) return 'private';
  if (repository.private === false) return 'public';
  throw new GitHubRepositoryDiscoveryError(
    'api-failure',
    'GitHub returned an invalid repository visibility.',
  );
}

/** Sort repository identities independently of the provider's page ordering. */
function compareRepositories(
  left: GitHubDiscoveredRepository,
  right: GitHubDiscoveredRepository,
): number {
  const leftIdentity = `${left.owner.toLowerCase()}/${left.name.toLowerCase()}`;
  const rightIdentity = `${right.owner.toLowerCase()}/${right.name.toLowerCase()}`;
  return leftIdentity < rightIdentity ? -1 : leftIdentity > rightIdentity ? 1 : 0;
}

/** Narrow unknown JSON values to object records. */
function requireRecord(value: unknown, subject: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new GitHubRepositoryDiscoveryError('api-failure', `GitHub returned invalid ${subject}.`);
  }
  return Object.fromEntries(Object.entries(value));
}

/** Require a non-empty provider string field. */
function requireString(value: unknown, subject: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new GitHubRepositoryDiscoveryError('api-failure', `GitHub returned invalid ${subject}.`);
  }
  return value;
}
