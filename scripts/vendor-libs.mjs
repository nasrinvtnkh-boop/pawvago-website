// Downloads a fixed version of supabase-js into vendor/ so the site no longer loads it from a CDN
// (a compromised CDN could steal login sessions). Run by .github/workflows/vendor-libs.yml.
// Usage: node scripts/vendor-libs.mjs [version]   (default: latest 2.x from npm)
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const version = process.argv[2] || (await (await fetch('https://registry.npmjs.org/@supabase/supabase-js/latest')).json()).version;
if (!/^2\.\d+\.\d+$/.test(version)) throw new Error('Unexpected version ' + version);
const res = await fetch(`https://cdn.jsdelivr.net/npm/@supabase/supabase-js@${version}/dist/umd/supabase.js`);
if (!res.ok) throw new Error('Download ' + res.status);
const code = await res.text();
if (code.length < 50000 || !code.includes('createClient')) throw new Error('File does not look like supabase-js');
await mkdir(new URL('../vendor/', import.meta.url), { recursive: true });
const sha384 = createHash('sha384').update(code).digest('base64');
await writeFile(new URL('../vendor/supabase.js', import.meta.url), `/*! @supabase/supabase-js ${version} (MIT). Vendored by scripts/vendor-libs.mjs */\n` + code);
const recorded = JSON.parse(await readFile(new URL('../vendor/versions.json', import.meta.url), 'utf8').catch(() => '{}'));
await writeFile(new URL('../vendor/versions.json', import.meta.url), JSON.stringify({ ...recorded, '@supabase/supabase-js': { version, source_sha384: sha384, fetched: new Date().toISOString().slice(0, 10) } }, null, 2) + '\n');
console.log('supabase-js', version, 'sha384-' + sha384);
