// Download Pokémon sprites straight from PokeMiners/pogo_assets — no local clone.
// Discovers the sprite folder via the GitHub tree API, then fetches each sprite
// from raw.githubusercontent.com, renamed to {dex}.png / {dex}_{form}.png.
//
//   node scripts/fetch-pokemon-images.ts           # download only what's missing
//   node scripts/fetch-pokemon-images.ts --dry     # discover + report, no download
//   node scripts/fetch-pokemon-images.ts --all     # (re)download everything
//   GH_TOKEN=<token> node scripts/fetch-pokemon-images.ts   # 5000/hr instead of 60/hr
//
// After fetching, bring the index's sprite paths up to date:
//   npm run build-pokemon-index -- --local --write
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { SPRITES_DIR, abs } from './lib/files.ts'
import { spriteDest } from './lib/pokeminers-sprites.ts'
import { hasFlag } from './lib/sources.ts'

const destDir = abs(SPRITES_DIR)
const REPO = process.env.POGO_ASSETS_REPO || 'PokeMiners/pogo_assets'
const BRANCH = process.env.POGO_ASSETS_BRANCH || 'master'
const dry = hasFlag('--dry')
const force = hasFlag('--all') || hasFlag('--force')

// A node of GitHub's git/trees API response.
interface TreeNode {
  path: string
  type: 'blob' | 'tree' | 'commit'
  sha: string
}
interface Tree {
  tree: TreeNode[]
  truncated?: boolean
}

const ghHeaders: Record<string, string> = { 'User-Agent': 'pogo-moves', Accept: 'application/vnd.github+json' }
if (process.env.GH_TOKEN) ghHeaders.Authorization = `Bearer ${process.env.GH_TOKEN}`

async function api(url: string): Promise<Tree> {
  const r = await fetch(url, { headers: ghHeaders })
  if (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') {
    throw new Error('GitHub API rate limit hit — set GH_TOKEN for 5000/hr (export GH_TOKEN=<token>).')
  }
  if (!r.ok) throw new Error(`GitHub API ${r.status}: ${url}`)
  return r.json() as Promise<Tree>
}

// Resolve the recursive tree under Images/ (smaller, avoids whole-repo truncation).
async function spriteTree(): Promise<TreeNode[]> {
  const root = await api(`https://api.github.com/repos/${REPO}/git/trees/${BRANCH}`)
  const images = root.tree.find((n) => n.path === 'Images' && n.type === 'tree')
  const sha = images ? images.sha : BRANCH
  const prefix = images ? 'Images/' : ''
  const t = await api(`https://api.github.com/repos/${REPO}/git/trees/${sha}?recursive=1`)
  if (t.truncated) console.warn('warning: tree truncated — some sprites may be missed.')
  return t.tree.map((n) => ({ ...n, path: prefix + n.path }))
}

async function main() {
  console.log(`discovering sprites in ${REPO}@${BRANCH} …`)
  const tree = await spriteTree()
  const wanted = new Map<string, string>() // dest filename -> repo path
  for (const node of tree) {
    if (node.type !== 'blob') continue
    const dest = spriteDest(node.path.split('/').pop() ?? '')
    if (dest) wanted.set(dest, node.path)
  }
  console.log(`found ${wanted.size} sprite files`)
  if (wanted.size === 0) throw new Error('no pm####.icon.png sprites found — PokeMiners layout may have changed.')

  mkdirSync(destDir, { recursive: true })
  const have = new Set(readdirSync(destDir))
  const targets = [...wanted].filter(([dest]) => force || !have.has(dest))
  console.log(`${targets.length} to ${dry ? 'fetch (dry run)' : 'download'} (${wanted.size - targets.length} already present)`)
  if (dry) {
    console.log('  sample:', targets.slice(0, 12).map(([d]) => d).join(', '))
    return
  }

  let got = 0
  let fail = 0
  for (const [dest, path] of targets) {
    const url = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${path.split('/').map(encodeURIComponent).join('/')}`
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'pogo-moves' } })
      if (!r.ok) {
        fail++
        continue
      }
      writeFileSync(resolve(destDir, dest), Buffer.from(await r.arrayBuffer()))
      if (++got % 50 === 0) console.log(`  …${got}`)
    } catch {
      fail++
    }
  }
  console.log(`done: ${got} downloaded, ${fail} failed, ${have.size} already present`)
  console.log('next: npm run build-pokemon-index -- --local --write')
}

main().catch((e: Error) => {
  console.error(e.message)
  process.exit(1)
})
