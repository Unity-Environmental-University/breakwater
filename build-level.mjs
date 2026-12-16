import { readFileSync as read, writeFileSync as write } from 'node:fs'
import { execFileSync as run } from 'node:child_process'
import { createHash } from 'node:crypto'
run(
  'cargo',
  [
    'build',
    '--release',
    '--target',
    'wasm32-unknown-unknown',
    '--features',
    'level',
    '--offline',
  ],
  { stdio: 'inherit' },
)
run(
  process.execPath,
  [
    'node_modules/typescript/bin/tsc',
    '--target',
    'es2022',
    '--strict',
    '--skipLibCheck',
    '--outFile',
    'target/level.js',
    'studio/api.d.ts',
    'studio/runtime.ts',
    'level/score.ts',
    'level/paint.ts',
    'level/play.ts',
    'level/lan.ts',
    'level/manual.ts',
  ],
  { stdio: 'inherit' },
)
const game = read('target/level.js', 'utf8'),
  core = read('target/wasm32-unknown-unknown/release/fugue.wasm')
const version = createHash('sha256')
  .update(core)
  .update(game)
  .digest('hex')
  .slice(0, 12)
write(
  'target/Breakwater.html',
  read('level/page.html', 'utf8')
    .replace('@@CORE@@', core.toString('base64'))
    .replace('@@VERSION@@', version)
    .replace('@@GAME@@', () => game),
)
