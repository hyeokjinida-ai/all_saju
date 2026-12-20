const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'downloads/saju_grade/ads_1221');
fs.mkdirSync(output, { recursive: true });
for (const [name, id] of [['no-pixel', ''], ['test-pixel', '123456789012345']]) {
  const env = { ...process.env, NEXT_DIST_DIR: '.next-' + name,
    NEXT_PUBLIC_SITE_URL: 'http://localhost:3218', NEXT_PUBLIC_SUPABASE_URL: 'http://your-project.invalid',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'local-build-placeholder', SUPABASE_SECRET_KEY: 'local-build-placeholder',
    NEXT_PUBLIC_TOSS_CLIENT_KEY: 'local-test-client', TOSS_SECRET_KEY: 'local-test-secret', LLM_MODEL: 'local-build-only',
    NEXT_PUBLIC_CLARITY_ID: '', NEXT_PUBLIC_META_PIXEL_ID: id, META_CAPI_ENABLED: '0',
    NEXT_PUBLIC_VERCEL_ENV: 'production', VERCEL_ENV: 'development', NEXT_TELEMETRY_DISABLED: '1' };
  const result = spawnSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], { cwd: root, env, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  const log = ((result.stdout || '') + (result.stderr || '')).split(/\r?\n/)
    .map(line => line.replace(/\t/g, '  ').trimEnd()).join('\n').trimEnd() + '\n';
  fs.writeFileSync(path.join(output, 'build-' + name + '.txt'), log);
  console.log(name + ': exit ' + result.status);
  if (result.status !== 0) { console.error(result.stderr, result.stdout); process.exit(1); }
}
