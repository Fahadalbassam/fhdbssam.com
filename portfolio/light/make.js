// Runs inside the room, opened with ?light while developing. Gives every surface its place in the light picture and hands the room to Blender.
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { BufferAttribute } from 'three'
import { measure, pack, place, prepare } from '../light-map.js'

export async function make({ scene, lit3d, doors, wardLight }, size) {
  const late = lit3d.filter(o => o.userData.late); lit3d = [...lit3d.filter(o => !o.userData.late), ...late] // the bedding has arrived by now, and light-map.js places it last
  for (const o of late) o.userData.late = null
  prepare(late)
  for (const o of lit3d) { const n = o.geometry.attributes.normal; if (n.itemSize === 4) o.geometry.setAttribute('normal', new BufferAttribute(Float32Array.from({ length: n.count * 3 }, (_, i) => n.getComponent(i / 3 | 0, i % 3)), 3)) } // Blender wants three numbers
  const { scale, places } = pack(measure(lit3d), size); place(lit3d, places)
  let i = 0; const mine = new Set(lit3d)
  scene.traverse(o => { if (!o.isMesh) return
    const m = [o.material].flat()[0], kind = mine.has(o) ? (o.userData.open ? 'open' : 'bake') : o.name.startsWith('flame') || o.name === 'sheer' ? 'gone' : m.isMeshBasicMaterial && !m.transparent ? 'glow' : m.transparent || o.isInstancedMesh ? 'gone' : 'see'
    o.name = `${o.name.startsWith('flame') || o.name === 'sheer' ? o.name : kind}:${kind}:${i++}` })
  wardLight.name = 'wardLight'
  const glb = () => new GLTFExporter().parseAsync(scene, { binary: true, maxTextureSize: 512 }), text = b => new Promise(done => { const r = new FileReader(); r.onload = () => done(r.result.split(',')[1]); r.readAsDataURL(new Blob([b])) })
  const closed = await text(await glb())
  doors[2].rotation.y = -1.95; doors[3].rotation.y = 1.95
  return { scale, places: [...places], meshes: lit3d.length, closed, open: await text(await glb()) }
}
