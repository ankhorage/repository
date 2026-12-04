/***
 * Reconcile and natively publish a project folder to its source repository.
 *
 * Devtools validates the initial file list before this call. Repository reconciles the selected
 * GitHub repository, stages only those paths, creates a native commit, and verifies the branch
 * head without using snapshot publication.
 *
 * @title Connect a repository
 * @usage
 * @readme
 */
import { publishInitialGitRepositoryAsync } from '@ankhorage/repository/github';

const result = await publishInitialGitRepositoryAsync({
  projectPath: './my-project',
  owner: 'ankhorage',
  name: 'my-project',
  branch: 'main',
  commitMessage: 'chore: initialize repository',
  paths: ['package.json', 'src/index.ts'],
});

console.log(JSON.stringify(result));
