# Works out the light that reaches every surface of the room, bounces included. Run by light/build.mjs.
import bpy, sys, json, math, time, numpy as np
from mathutils import Vector
work, size, samples = sys.argv[sys.argv.index('--') + 1:][:3]; size, samples = int(size), int(samples)
MOST = 6.0  # the brightest light the picture can hold (lit.js multiplies by this)
# strength in watts, and colour
POWER = {'flame-chandelier': (27, (1, .69, .39)), 'flame-wall': (15, (1, .66, .36)), 'flame-desk': (9, (1, .62, .32))}
WINDOW, SKY = 46, (.64, .75, 1.0)

def bake(name, kind):
    bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=f'{work}/{name}.glb')
    targets = []
    for o in list(scene.objects):
        if o.type == 'LIGHT':
            if o.name.startswith('wardLight') and kind == 'open': lamp(o.matrix_world.translation, 6, (1, .72, .42), .03)
            bpy.data.objects.remove(o); continue
        if o.type != 'MESH': continue
        what = o.name.split(':')
        if what[0] in POWER: lamp(o.matrix_world.translation, *POWER[what[0]], .016)
        if len(what) < 2: continue
        if what[1] == 'gone' and what[0] != 'sheer' or what[0] == 'sheer': bpy.data.objects.remove(o); continue
        if what[1] == kind: targets.append(o)
    a = bpy.data.lights.new('window', 'AREA'); a.shape = 'RECTANGLE'; a.size, a.size_y = 1.05, 1.75; a.energy = WINDOW; a.color = SKY; a.spread = math.pi
    w = bpy.data.objects.new('window', a); w.location = (.95, 2.12, 1.42); w.rotation_euler = (math.radians(-90), 0, 0); scene.collection.objects.link(w)   # shines into the room, towards -y here
    for m in bpy.data.materials:
        if not m.node_tree: continue
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                for k, v in (('Metallic', 0), ('Roughness', 1), ('Specular IOR Level', 0), ('Sheen Weight', 0), ('Coat Weight', 0)):
                    for l in list(n.inputs[k].links): m.node_tree.links.remove(l)
                    n.inputs[k].default_value = v
                for l in list(n.inputs['Normal'].links): m.node_tree.links.remove(l)
                if n.inputs['Emission Strength'].default_value: n.inputs['Emission Strength'].default_value *= .15
            if n.type in ('EMISSION', 'BACKGROUND'): n.inputs['Strength'].default_value = .9
    image = bpy.data.images.new('light', size, size, float_buffer=True, alpha=True); image.generated_color = (0, 0, 0, 0)
    for o in scene.objects: o.select_set(False)
    bpy.context.view_layer.objects.active = targets[0]
    for o in targets: o.select_set(True)
    if len(targets) > 1: bpy.ops.object.join() # one surface is baked in one go; hundreds would each prepare the whole room again
    whole, count = bpy.context.view_layer.objects.active, len(targets)
    for o in [whole]:
        me = o.data; print('LIGHT maps', [l.name for l in me.uv_layers], len(me.vertices), 'points'); me.uv_layers.active_index = 1; me.uv_layers[1].active = True
        for i, m in enumerate(me.materials): # every material needs the picture as its target
            t = m.node_tree.nodes.get('target') or m.node_tree.nodes.new('ShaderNodeTexImage'); t.name = 'target'; t.image = image; m.node_tree.nodes.active = t
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'; print('LIGHT device', d.name, d.type, d.use, flush=True)
    scene.render.engine = 'CYCLES'; c = scene.cycles; c.device = 'GPU'; c.samples = samples; c.use_adaptive_sampling = False; c.max_bounces = c.diffuse_bounces = 8; c.sample_clamp_indirect = 6; c.use_denoising = False
    b = scene.render.bake; b.use_pass_direct = b.use_pass_indirect = True; b.use_pass_color = False; b.margin = 0; b.use_clear = False
    t = time.time(); bpy.ops.object.bake(type='DIFFUSE', use_clear=False, margin=0)
    px = np.empty(size * size * 4, 'f'); image.pixels.foreach_get(px); print('BAKED', kind, count, 'surfaces in', round(time.time() - t), 's', flush=True)
    return px.reshape(size, size, 4)
def lamp(at, watts, color, r):
    l = bpy.data.lights.new('l', 'POINT'); l.energy = watts; l.color = color; l.shadow_soft_size = r; o = bpy.data.objects.new('l', l); o.location = at; bpy.context.scene.collection.objects.link(o)

def clean(px): # takes the leftover grain out with Open Image Denoise, through a small compositor tree
    bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; n = px.shape[0]
    scene.render.resolution_x = scene.render.resolution_y = n; scene.render.resolution_percentage = 100; scene.camera = bpy.data.objects.new('c', bpy.data.cameras.new('c')); scene.collection.objects.link(scene.camera)
    scene.render.engine = 'CYCLES'; scene.cycles.samples = 1; scene.view_settings.view_transform = 'Raw'
    im = bpy.data.images.new('grain', n, n, float_buffer=True, alpha=True, is_data=True); full = np.ones((n, n, 4), 'f'); full[..., :3] = px; im.pixels.foreach_set(full.ravel()); im.update()
    t = bpy.data.node_groups.new('clean', 'CompositorNodeTree'); scene.compositing_node_group = t; t.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    a, d, o = t.nodes.new('CompositorNodeImage'), t.nodes.new('CompositorNodeDenoise'), t.nodes.new('NodeGroupOutput'); a.image = im
    t.links.new(a.outputs['Image'], d.inputs['Image']); t.links.new(d.outputs['Image'], o.inputs[0])
    scene.render.image_settings.file_format = 'OPEN_EXR'; scene.render.image_settings.color_depth = '32'; scene.render.filepath = f'{work}/clean.exr'; bpy.ops.render.render(write_still=True)
    back = bpy.data.images.load(bpy.path.abspath(f'{work}/clean.exr'), check_existing=False); back.colorspace_settings.name = 'Non-Color'; q = np.empty(n * n * 4, 'f'); back.pixels.foreach_get(q); q = q.reshape(n, n, 4)[..., :3]
    print('LIGHT cleaned', 'grain', float(np.abs(px[1:] - px[:-1]).mean()), '->', float(np.abs(q[1:] - q[:-1]).mean()), 'mean', float(px.mean()), '->', float(q.mean()), flush=True); return np.maximum(q, 0)
def spread(px): # fills the gaps between pieces with their neighbours, so no dark edges show from far away
    c, a = px[..., :3] * (px[..., 3:] > 0), (px[..., 3] > 0).astype('f'); levels = [(c, a)]
    while levels[-1][1].shape[0] > 1:
        c, a = levels[-1]; s = lambda v: v[::2, ::2] + v[1::2, ::2] + v[::2, 1::2] + v[1::2, 1::2]; n = s(a); levels.append((s(c * a[..., None]) / np.maximum(n, 1)[..., None], (n > 0).astype('f')))
    c = levels[-1][0]
    for fine, a in reversed(levels[:-1]): c = np.where(a[..., None] > 0, fine, c.repeat(2, 0).repeat(2, 1))
    return c
def smooth(px, mask): # small pieces keep some grain, because the cleaner takes it for detail. Each spot is averaged with those near it that are about as bright, and never with another piece.
    n = px.shape[0]; piece = np.zeros((n, n), 'i4'); k = 65535 / n
    for i, (x, y, w, h) in enumerate(np.array(json.load(open('light-map.json'))).reshape(-1, 4) / k): x, y = round(x - .5), round(y - .5); piece[y:y + round(h) + 2, x:x + round(w) + 2] = i + 1
    piece[~mask] = 0; R = 3
    def average(v, guide, reach, soft):
        total, weight = np.zeros_like(v), np.zeros((n, n), 'f')
        for dy in range(-reach, reach + 1):
            for dx in range(-reach, reach + 1):
                here, there = (slice(max(-dy, 0), n - max(dy, 0)), slice(max(-dx, 0), n - max(dx, 0))), (slice(max(dy, 0), n + min(dy, 0)), slice(max(dx, 0), n + min(dx, 0)))
                w = (piece[here] == piece[there]) * np.float32(math.exp(-(dx * dx + dy * dy) / (reach * reach * .9)))
                if guide is not None: w = w * np.exp(-((guide[here] - guide[there]) / soft) ** 2)
                total[here] += v[there] * (w[..., None] if v.ndim == 3 else w); weight[here] += w
        return total / np.maximum(weight, 1e-6)[..., None] if v.ndim == 3 else total / np.maximum(weight, 1e-6)
    guide = average(np.log(px.mean(-1) + .02), None, 1, 0)
    return np.where(mask[..., None], average(px, guide, R, .22), px)
if samples: # 0 keeps the last calculation and only cleans and saves it again
    a, b = bake('closed', 'bake'), bake('open', 'open'); np.save(f'{work}/light.npy', np.where(b[..., 3:] > 0, b, a).astype('f2'))
px = np.load(f'{work}/light.npy').astype('f')
# No light at all means the spot is buried inside something, like a wall behind another wall. It would show as a dark line where the two meet, so it takes its neighbours' light instead.
buried = px[..., :3].sum(-1) < 1e-4; near = buried.copy()
for axis in (0, 1):
    for step in (-1, 1): near |= np.roll(buried, step, axis)
px[near] = 0
lit = px[..., :3][px[..., 3] > 0]; print('LIGHT median', np.median(lit), '99%', np.percentile(lit, 99), 'covered', round(float((px[..., 3] > 0).mean()), 3))
full = spread(px); mask = px[..., 3:] > 0; full = spread(np.concatenate([clean(full), mask.astype('f')], -1)); full = spread(np.concatenate([smooth(full, mask[..., 0]), mask.astype('f')], -1)); v = np.clip(full * math.pi / MOST, 0, 1); v = np.where(v <= .0031308, v * 12.92, 1.055 * np.power(np.maximum(v, 1e-9), 1 / 2.4) - .055)
grain = np.random.default_rng(1).random((size, size, 1)) - .5 # hides the steps between neighbouring shades
np.clip(v * 255 + .5 + grain * .8, 0, 255).astype('u1').tofile(f'{work}/light.rgb')
