// The room's light is worked out once, in Blender, and kept as one picture. Here every surface finds its own piece of that picture.
// The pieces are placed once too (light-map.json, written by light/build.mjs), so they can never land differently in another browser.
import * as THREE from 'three'

// a chart is a part of a surface that unfolds flat: the whole of a sheet, one side of a box, one end of a cylinder
const chartsOf = g => g.groups.length > 1 ? g.groups : [{ start: 0, count: Infinity }]
export const bakes = o => o.isMesh && !o.isInstancedMesh && o.userData.light !== false && [o.material].flat().every(m => m.isMeshStandardMaterial && !m.transparent)
export function surfaces(scene) { const all = []; scene.traverse(o => bakes(o) && all.push(o)); return all }

// Shapes cut out of a flat outline have sides that reuse the same coordinates as the front, so they unfold by the way they face.
function byFacing(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), p = g.attributes.position, n = p.count / 3, sides = [[], [], [], [], [], []], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    a.fromBufferAttribute(p, i * 3); b.fromBufferAttribute(p, i * 3 + 1).sub(a); c.fromBufferAttribute(p, i * 3 + 2).sub(a)
    const q = b.cross(c).toArray(), k = [0, 1, 2].reduce((m, j) => Math.abs(q[j]) > Math.abs(q[m]) ? j : m, 0); sides[k * 2 + (q[k] < 0 ? 1 : 0)].push(i)
  }
  const out = new THREE.BufferGeometry(), order = sides.flat()
  for (const [name, at] of Object.entries(g.attributes)) { const v = new Float32Array(order.length * 3 * at.itemSize); order.forEach((t, i) => v.set(at.array.subarray(t * 3 * at.itemSize, (t + 1) * 3 * at.itemSize), i * 3 * at.itemSize)); out.setAttribute(name, new THREE.BufferAttribute(v, at.itemSize)) }
  const flat = new Float32Array(order.length * 6); let start = 0
  sides.forEach((s, k) => { if (!s.length) return
    const [u, v] = [0, 1, 2].filter(j => j !== k >> 1), pos = out.attributes.position
    for (let i = start; i < start + s.length * 3; i++) { flat[i * 2] = pos.getComponent(i, u); flat[i * 2 + 1] = pos.getComponent(i, v) }
    out.addGroup(start, s.length * 3, 0); start += s.length * 3 })
  out.setAttribute('own', new THREE.BufferAttribute(flat, 2)); return out
}

// own = where each point lies on its flat chart. Read before the surface textures are laid out in metres.
export function keepOwn(g) { if (!g.attributes.own) g.setAttribute('own', g.attributes.uv.clone()); return g }
export function prepare(meshes) {
  const seen = new Set()
  for (const o of meshes) {
    if (o.userData.late) continue // its shape is still on the way
    if (o.geometry.type.startsWith('Extrude') || o.geometry.userData.cut) o.geometry = byFacing(o.geometry)
    else if (seen.has(o.geometry)) o.geometry = o.geometry.clone()
    seen.add(o.geometry); keepOwn(o.geometry)
  }
}
// for each chart: which points it uses, and the edges of its own coordinates
function* charts(g) {
  const ix = g.index, own = g.attributes.own, all = ix?.count ?? own.count
  for (const { start, count } of chartsOf(g)) {
    const end = Math.min(start + count, all), box = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = start; i < end; i++) { const k = ix ? ix.getX(i) : i, u = own.getX(k), v = own.getY(k); box[0] = Math.min(box[0], u); box[1] = Math.min(box[1], v); box[2] = Math.max(box[2], u); box[3] = Math.max(box[3], v) }
    yield { start, end, box, at: i => ix ? ix.getX(i) : i }
  }
}
// places = [x, y, w, h] per chart, in sixteenths of a thousandth of the picture (0 to 65535), in the order the room is built
export function place(meshes, places) {
  let k = 0
  const late = meshes.filter(o => o.userData.late), lay = (o, places, k) => {
    const g = o.geometry, own = g.attributes.own, uv = new Uint16Array(own.count * 2)
    for (const { start, end, box: [l, b, r, t], at } of charts(g)) {
      const [x, y, w, h] = places.subarray(k, k += 4)
      for (let i = start; i < end; i++) { const n = at(i); uv[n * 2] = x + (own.getX(n) - l) / (r - l || 1) * w; uv[n * 2 + 1] = y + (own.getY(n) - b) / (t - b || 1) * h }
    }
    g.setAttribute('uv1', new THREE.BufferAttribute(uv, 2, true)); g.deleteAttribute('own'); return k
  }
  for (const o of meshes) if (!o.userData.late) k = lay(o, places, k)
  for (const o of late) { const mine = places.subarray(k, k += o.userData.late.length * 4); if (o.geometry.attributes.own) lay(o, mine, 0); else o.userData.arrive = () => lay(o, mine, 0) }
  if (k !== places.length) throw new Error(`The light picture was made for another room: ${places.length / 4} pieces, but the room has ${k / 4}. Run light/build.mjs.`)
}

// ---------- only while making the light picture ----------
// real width and height of every chart, in metres, and how much of the picture it deserves
export function measure(meshes, heart = new THREE.Vector3(0, 1.3, 0)) {
  const list = [], P = [0, 1, 2].map(() => new THREE.Vector3()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3(), mid = new THREE.Vector3(), way = new THREE.Vector3()
  for (const o of meshes) {
    if (o.userData.late) continue
    o.updateWorldMatrix(true, false); const g = o.geometry, pos = g.attributes.position, own = g.attributes.own
    for (const { start, end, box: [l, b, r, t], at } of charts(g)) {
      let area = 0, flat = 0, du = 0, dv = 0; const N = new THREE.Vector3(), M = new THREE.Vector3()
      for (let i = start; i < end; i += 3) {
        const id = [0, 1, 2].map(j => at(i + j)); id.forEach((q, j) => P[j].fromBufferAttribute(pos, q).applyMatrix4(o.matrixWorld))
        e1.subVectors(P[1], P[0]); e2.subVectors(P[2], P[0]); n.crossVectors(e1, e2); const A = n.length() / 2; if (!A) continue
        const [u1, v1, u2, v2] = [own.getX(id[1]) - own.getX(id[0]), own.getY(id[1]) - own.getY(id[0]), own.getX(id[2]) - own.getX(id[0]), own.getY(id[2]) - own.getY(id[0])], d = u1 * v2 - u2 * v1
        area += A; N.add(n); M.addScaledVector(mid.copy(P[0]).add(P[1]).add(P[2]).divideScalar(3), A); flat += Math.abs(d) // stretch, averaged over the flat chart so slivers count for nothing
        du += way.copy(e1).multiplyScalar(v2).addScaledVector(e2, -v1).length(); dv += way.copy(e2).multiplyScalar(u1).addScaledVector(e1, -u2).length()
      }
      const w = du / (flat || 1) * (r - l), h = dv / (flat || 1) * (t - b); N.normalize(); M.divideScalar(area || 1)
      const away = N.dot(way.copy(heart).sub(M).normalize()) < -0.25, under = N.y < -0.8 && M.y < 1.4 && N.length() > 0
      let k = o.userData.light ?? 1; if (area > 0.5 && away) k *= 0.06; else if (under || away && area > 0.02) k *= 0.3; if (area < 0.02) k *= 1.5
      list.push([w * k, h * k])
    }
  }
  for (const o of meshes) if (o.userData.late) list.push(...o.userData.late.map(([w, h], i) => i ? [w * 0.3, h * 0.3] : [w * 1.3, h * 1.3]))
  return list
}
// rows of pieces, tallest first, at the largest scale that fits
export function pack(list, size, gap = 4) {
  const order = list.map((_, i) => i).sort((a, b) => list[b][1] - list[a][1] || a - b)
  const lay = s => { const out = []; let x = 0, y = 0, row = 0
    for (const i of order) { const w = Math.max(2, Math.round(list[i][0] * s)), h = Math.max(2, Math.round(list[i][1] * s)); if (w + gap > size) return null
      if (x + w + gap > size) { x = 0; y += row; row = 0 } if (y + h + gap > size) return null
      out[i] = [x + gap / 2, y + gap / 2, w, h]; x += w + gap; row = Math.max(row, h + gap) }
    return out }
  let lo = 1, hi = 4000; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; lay(m) ? lo = m : hi = m }
  const k = 65535 / size
  return { scale: lo, places: Uint16Array.from(lay(lo).flatMap(([x, y, w, h]) => [(x + 0.5) * k, (y + 0.5) * k, (w - 1) * k, (h - 1) * k])) }
}
