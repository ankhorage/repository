import { expect, test } from 'bun:test';

import { runBranchesCommandAsync } from './branches/runBranchesCommandAsync.js';
import { runDiscoverCommandAsync } from './discover/runDiscoverCommandAsync.js';

const context = {
  env: {},
  writeStderr: () => undefined,
  writeStdout: () => undefined,
};

test('rejects discovery command argument counts before invoking GitHub', async () => {
  expect(await runDiscoverCommandAsync({ argv: [], context })).toEqual({ exitCode: 2 });
  expect(await runDiscoverCommandAsync({ argv: ['ankhorage', 'repository'], context })).toEqual({
    exitCode: 2,
  });
});

test('rejects branch command argument counts before invoking GitHub', async () => {
  expect(await runBranchesCommandAsync({ argv: [], context })).toEqual({ exitCode: 2 });
  expect(
    await runBranchesCommandAsync({
      argv: ['https://github.com/ankhorage/repository', 'unexpected'],
      context,
    }),
  ).toEqual({ exitCode: 2 });
});
