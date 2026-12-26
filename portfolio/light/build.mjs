// Makes the room's light picture again. Needed after anything in the room moves, changes size or changes colour.
//   1. npm run dev
//   2. node light/build.mjs [samples] [light | picture]  the last word skips the steps before it      PLAYWRIGHT and BLENDER can point at those programs
import { createRequire } from 'node:module'; import { spawnSync } from 'node:child_process'; import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'; import sharp from 'sharp'
const require = createRequire(import.meta.url), { PLAYWRIGHT = 'playwright-core', BLENDER = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe', CDP, ROOM = 'http://127.0.0.1:5188', WORK = 'light/work' } = process.env
const SIZE = 4096, samples = process.argv[2] ?? '256', only = process.argv[3]
mkdirSync(WORK, { recursive: true })
if (!only) {
  const pw = require(PLAYWRIGHT), b = CDP ? await pw.chromium.connectOverCDP(CDP) : await pw.chromium.launch({ channel: 'chrome' }), p = await (b.contexts()[0] ?? await b.newContext()).newPage()
  p.on('pageerror', e => console.log('page:', e.message)); p.on('console', m => m.type() === 'error' && console.log('page:', m.text().slice(0, 400))); await p.goto(`${ROOM}/?light&lang=en`); await p.waitForFunction(() => window.__room?.frames > 0, null, { timeout: 90000 }); await p.waitForTimeout(1500)
  const r = await p.evaluate(size => window.__room.make(size), SIZE); await p.close()
  writeFileSync('light-map.json', JSON.stringify(r.places)); for (const k of ['closed', 'open']) writeFileSync(`${WORK}/${k}.glb`, Buffer.from(r[k], 'base64'))
  console.log(`${r.meshes} surfaces, ${r.places.length / 4} pieces, ${Math.round(r.scale)} dots a metre`)
}
if (only !== 'picture') {
  const done = spawnSync(BLENDER, ['-b', '--python-exit-code', '1', '--python', 'light/bake.py', '--', WORK, String(SIZE), samples], { encoding: 'utf8', maxBuffer: 1e9 })
  console.log((done.stdout + done.stderr).split('\n').filter(l => /BAKED|LIGHT|Error|error|Traceback|line /.test(l)).join('\n')); if (done.status) process.exit(1)
}
// brightness is kept as square roots of the share of the brightest, which is how ordinary pictures store light, so nothing special is needed to read it
const raw = readFileSync(`${WORK}/light.rgb`), image = sharp(raw, { raw: { width: SIZE, height: SIZE, channels: 3 } })
mkdirSync('public/tex/small', { recursive: true })
await image.clone().webp({ quality: 95, smartSubsample: true, effort: 5 }).toFile('public/tex/light.webp').then(i => console.log('light.webp', Math.round(i.size / 1024), 'KB'))
await image.clone().resize(2048).webp({ quality: 92, smartSubsample: true, effort: 5 }).toFile('public/tex/small/light.webp').then(i => console.log('small', Math.round(i.size / 1024), 'KB'))
process.exit(0)
