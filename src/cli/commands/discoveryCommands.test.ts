import { expect, test } from 'bun:test';

import { runBranchesCommandAsync } from './branches/runBranchesCommandAsync.js';
import { runDiscoverCommandAsync } from './discover/runDiscoverCommandAsync.js';

test('rejects discovery command argument counts before invoking GitHub', async () => {
  expect(await runDiscoverCommandAsync({ argv: [] })).toEqual({ exitCode: 2 });
  expect(await runDiscoverCommandAsync({ argv: ['ankhorage', 'repository'] })).toEqual({
    exitCode: 2,
  });
});

test('rejects branch command argument counts before invoking GitHub', async () => {
  expect(await runBranchesCommandAsync({ argv: [] })).toEqual({ exitCode: 2 });
  expect(
    await runBranchesCommandAsync({
      argv: ['https://github.com/ankhorage/repository', 'unexpected'],
    }),
  ).toEqual({ exitCode: 2 });
});
