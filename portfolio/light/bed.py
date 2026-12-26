# Drops a filled duvet and a pillow onto the bed with Blender's cloth simulation, and saves them for the room.
# blender -b --python light/bed.py -- <out.bin> <preview.png> [fineness, 0.5 for a quick look]
import bpy, sys, math, struct, array, mathutils
from mathutils import noise, Vector
out, preview, fine = (sys.argv[sys.argv.index('--') + 1:] + ['0.8'])[:3]; fine = float(fine)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
FRAMES = 110; scene.frame_end = FRAMES; scene.render.fps = 24

def box(name, w, d, h, x, y, z, r=0.05):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + h / 2)); o = bpy.context.object; o.name = name; o.scale = (w, d, h); bpy.ops.object.transform_apply(scale=True)
    m = o.modifiers.new('b', 'BEVEL'); m.width = r; m.segments = 3
    c = o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = 0.006; o.collision.cloth_friction = 60; return o
# room axes: x right, y up, head of the bed at +z. Here: x, -z, y
box('base', 1.6, 1.95, 0.27, 0, 0, 0.03, 0.03); mattress = box('mattress', 1.55, 1.9, 0.22, 0, 0, 0.29, 0.07); box('head', 1.7, 0.14, 1.12, 0, -1.0, 0, 0.02); box('floor', 6, 6, 0.1, 0, 0, -0.1, 0.01)

def bag(name, w, d, nx, ny, lift, shape):  # two sheets joined all the way round
    v, f, uv = [], [], []; at = {}
    for s in (1, -1):
        for i in range(nx + 1):
            for j in range(ny + 1):
                rim = i in (0, nx) or j in (0, ny)
                if s < 0 and rim: at[(s, i, j)] = at[(1, i, j)]; continue
                at[(s, i, j)] = len(v); v.append(shape(i / nx - .5, j / ny - .5, 0 if rim else s * lift))
        for i in range(nx):
            for j in range(ny):
                q = [at[(s, i, j)], at[(s, i + 1, j)], at[(s, i + 1, j + 1)], at[(s, i, j + 1)]]; c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                if s < 0: q.reverse(); c.reverse()
                f.append(q); uv += [((a / nx), (b / ny) + (0 if s > 0 else 2)) for a, b in c]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); layer = me.uv_layers.new(name='own')
    for k, c in enumerate(uv): layer.data[k].uv = c
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); return o
def cloth(o, pressure, bend, mass, shrink=0, self_hit=True):
    m = o.modifiers.new('cloth', 'CLOTH'); s, c = m.settings, m.collision_settings
    s.quality = 5; s.mass = mass; s.tension_stiffness = s.compression_stiffness = 18; s.shear_stiffness = 6; s.bending_stiffness = bend; s.air_damping = 1.2; s.tension_damping = s.compression_damping = 6; s.bending_damping = 0.6
    s.use_pressure = True; s.uniform_pressure_force = pressure; s.shrink_min = shrink
    c.collision_quality = 2; c.distance_min = 0.006; c.use_self_collision = self_hit; c.self_distance_min = 0.006; c.self_friction = 8
    m.point_cache.frame_end = FRAMES; return m

W, D = 2.95, 2.1
def fall(u, v, l):  # pushed together a little and turned, so it lands in real folds
    n = noise.noise_vector(Vector((u * 2.2, v * 2.2, 3.7)))
    x, y = u * W * 0.75 + n.x * 0.05, v * D * 0.8 + n.y * 0.05
    z = 0.70 + 0.08 * math.sin(u * 19 + math.sin(v * 6) * 1.5) + 0.05 * n.z + 0.07 * noise.noise(Vector((u * 7, v * 5, 9))) + l
    s = (-0.30 - v) * D * 0.8 # the top is turned back over a soft bend, as when someone got up
    if s > 0:
        R = 0.05; y += s
        if s < math.pi * R: y -= R * math.sin(s / R); z += R * (1 - math.cos(s / R)) - l * (1 - math.cos(s / R))
        else: y += s - math.pi * R; z += 2 * R - 2 * l
    a = 0.055; return (x * math.cos(a) - y * math.sin(a) + 0.02, x * math.sin(a) + y * math.cos(a) + 0.24, z)
duvet = bag('duvet', W, D, round(140 * fine), round(102 * fine), 0.010, fall); cloth(duvet, 0.5, 0.03, 0.3)
def plump(u, v, l): return (u * 0.70, v * 0.46 - 0.66, 0.60 + l * (1 - 0.6 * max(abs(u), abs(v)) * 2))
pillow = bag('pillow', 0.70, 0.46, round(56 * fine), round(38 * fine), 0.05, plump); pillow.location.x = -0.39; cloth(pillow, 26, 0.6, 0.3, -0.06)

for f in range(1, FRAMES + 1):
    scene.frame_set(f)
    if f % 20 == 0: at = [v.co for v in duvet.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices]; print('FRAME', f, [tuple(round(g(c[i] for c in at), 2) for g in (min, max)) for i in range(3)], flush=True)
for o in (duvet, pillow): m = o.modifiers.new('s', 'SMOOTH'); m.factor = 0.4; m.iterations = 2

# keep what can be seen, share normals across the seam, and pack: counts, then positions, normals, own coordinates, triangles
deps = bpy.context.evaluated_depsgraph_get(); blob = b''
for o in (duvet, pillow):
    ev = o.evaluated_get(deps); me = ev.to_mesh(); me.calc_loop_triangles(); layer = me.uv_layers['own'].data; M = ev.matrix_world
    if o is pillow: M = mathutils.Matrix.Translation((0.39, 0, 0)) @ M
    N = [v.normal.copy() for v in me.vertices]; keep = {}; pos, nor, own = array.array('h'), array.array('b'), array.array('H'); tris = [array.array('H'), array.array('H')]
    inside = lambda c: mattress is not None and abs(c.x) < 0.74 and -0.92 < c.y < 0.92
    for t in me.loop_triangles:
        low = layer[t.loops[0]].uv[1] > 1.5; c = M @ t.center
        if low and inside(c) and t.normal.z < 0.1 and c.z < 0.56: continue
        for l in t.loops:
            v = me.loops[l].vertex_index; k = (v, low)
            if k not in keep:
                keep[k] = len(keep); p = M @ me.vertices[v].co; n = N[v]; u = layer[l].uv
                pos.extend(round(c * 10000) for c in (p.x, p.z, -p.y)); nor.extend(round(c * 127) for c in (n.x, n.z, -n.y)); nor.append(0); own.extend(round(min(1, max(0, c)) * 65535) for c in (u[0], u[1] - (2 if low else 0)))
            tris[low].append(keep[k])
    if len(keep) > 65535: raise SystemExit('too many points')
    a, b = tris; pos.extend([0] * (len(keep) % 2))
    blob += struct.pack('<III', len(keep), len(a), len(b)) + pos.tobytes() + nor.tobytes() + own.tobytes() + (a + b).tobytes() + b'\0' * (2 * ((len(a) + len(b)) % 2))
    print('KEPT', o.name, len(keep), 'points', (len(a) + len(b)) // 3, 'triangles')
open(out, 'wb').write(blob); print('SIZE', len(blob))

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam; cam.location = (-1.7, 2.1, 1.7); cam.rotation_euler = (Vector((0.1, -0.1, 0.45)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 28
l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); l.data.energy = 60; l.data.size = 0.6; l.location = (-1.6, -0.8, 2.2); l.rotation_euler = (Vector((0, 0, 0.5)) - l.location).to_track_quat('-Z', 'Y').to_euler(); scene.collection.objects.link(l)
scene.world = bpy.data.worlds.new('w'); scene.world.color = (0.25, 0.25, 0.27)
for o in (duvet, pillow):
    for p in o.data.polygons: p.use_smooth = True
p2 = pillow.copy(); 
scene.render.engine = 'BLENDER_EEVEE'; scene.render.resolution_x = 1100; scene.render.resolution_y = 700; scene.render.filepath = preview; bpy.ops.render.render(write_still=True)
