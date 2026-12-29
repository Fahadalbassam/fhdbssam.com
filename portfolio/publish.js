// npm run publish: sends the committed code to both repos, and the web pictures to the private one, which then puts both sites online.
// The pictures travel on a branch of their own, so they can never end up in the public repo.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PRIVATE = 'origin', PUBLIC = 'public'
const dir = mkdtempSync(join(tmpdir(), 'pictures-'))
const git = (args, env) => execFileSync('git', args, { encoding: 'utf8', env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] }).trim()
const push = (...args) => execFileSync('git', ['push', ...args], { stdio: 'inherit' })
if (git(['branch', '--show-current']) !== 'main') throw new Error('Switch to main first')
if (git(['status', '--porcelain'])) throw new Error('Commit your changes first')
if (!existsSync('public/art')) throw new Error('My own pictures are not on this computer')
execFileSync(process.execPath, ['pictures.js'], { stdio: 'inherit' })
try {
  const own = { GIT_INDEX_FILE: join(dir, 'index') } // a separate index, so nothing here touches the real one
  git(['-C', 'public', 'add', '--force', 'web', 'web-room'], { ...own, GIT_DIR: git(['rev-parse', '--absolute-git-dir']), GIT_WORK_TREE: '.' })
  const tree = git(['write-tree'], own)
  git(['fetch', '--quiet', PRIVATE])
  let last = ''; try { last = git(['rev-parse', '--verify', '--quiet', `refs/remotes/${PRIVATE}/pictures`]) } catch { /* the first time */ }
  if (!last || git(['rev-parse', `${last}^{tree}`]) !== tree) push(PRIVATE, `${git(['commit-tree', tree, ...(last ? ['-p', last] : []), '-m', 'Update the pictures'])}:refs/heads/pictures`)
} finally { rmSync(dir, { recursive: true, force: true }) }
push(PUBLIC, 'main'); push(PRIVATE, 'main')
