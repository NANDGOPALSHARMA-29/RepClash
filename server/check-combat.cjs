// Run only against ephemeral local databases. Neither test uses the normal app DB.
const { spawnSync } = require('node:child_process');
const env = { ...process.env, REP_CLASH_MONGO_TEST: '1', NODE_ENV: 'test' };
env.MONGOMS_VERSION ||= '8.3.16';
const watch = process.argv.includes('--watch');
for (const args of [
  ['--test', 'combat.test.cjs'],
  ['combat.browser.cjs', ...(watch ? ['--watch'] : [])],
]) {
  const child = spawnSync(process.execPath, args, { cwd: __dirname, env, stdio: 'inherit' });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
}
