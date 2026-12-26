// Draws the room, then darkens the finest creases and contact points (ambient occlusion), lets bright lamps glow a little,
// and finishes with tone mapping, a light vignette and dithering that stops dark walls from banding.
// When nothing moves, frames that are each shifted by part of a pixel are averaged, which gives far finer edges and textures than one frame can.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
const depthGLSL = `
  uniform sampler2D tDepth; uniform vec2 clip;
  float viewZ(vec2 uv) { float d = textureLod(tDepth, uv, 0.).r; return clip.x * clip.y / ((clip.y - clip.x) * d - clip.y); }`
const pass = (uniforms, fragmentShader) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: 'varying vec2 vUv;' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }))

export function createPost(renderer, samples = 4) {
  const size = new THREE.Vector2()
  const beauty = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) })
  const half = () => new THREE.WebGLRenderTarget(1, 1, { format: THREE.RedFormat, depthBuffer: false })
  const a = half(), b = half()
  const colour = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }), sum = colour(), glow = [colour(), colour(), colour(), colour()]
  const clip = { value: new THREE.Vector2() }, tDepth = { value: beauty.depthTexture }

  // Scalable ambient obscurance: how much nearby geometry rises above each surface
  const shade = pass({ tDepth, clip, proj: { value: new THREE.Vector2() }, texel: { value: new THREE.Vector2() }, turn: { value: 0 } }, `${depthGLSL}
    uniform vec2 proj, texel;
    uniform float turn; const int N = 12; const float RADIUS = 0.22;
    vec3 at(vec2 uv) { float z = viewZ(uv); return vec3((uv * 2. - 1.) * proj * -z, z); }
    void main() {
      if (textureLod(tDepth, vUv, 0.).r >= 1.) { gl_FragColor = vec4(1.); return; }
      vec3 p = at(vUv);
      vec3 l = p - at(vUv - vec2(texel.x, 0.)), r = at(vUv + vec2(texel.x, 0.)) - p, d = p - at(vUv - vec2(0., texel.y)), u = at(vUv + vec2(0., texel.y)) - p;
      vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
      vec2 reach = min(vec2(RADIUS) / (proj * -p.z * 2.), vec2(0.22, 0.3));
      float spin = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + turn), sum = 0.;
      for (int i = 0; i < N; i++) {
        float k = (float(i) + 0.5) / float(N), t = k * 6.2832 * 5. + spin;
        vec3 v = at(vUv + vec2(cos(t), sin(t)) * k * reach) - p;
        float vv = dot(v, v), f = max(RADIUS * RADIUS - vv, 0.) / (RADIUS * RADIUS);
        sum += f * f * max((dot(v, n) - 0.004 + 0.0025 * p.z) / sqrt(vv + 1e-4), 0.);
      }
      gl_FragColor = vec4(clamp(1. - sum * 2.2 / float(N), 0., 1.));
    }`)
  const blur = pass({ tDepth, clip, tAO: { value: null }, dir: { value: new THREE.Vector2() } }, `${depthGLSL}
    uniform sampler2D tAO; uniform vec2 dir;
    void main() {
      float z = viewZ(vUv), sum = 0., total = 0.;
      for (int i = -4; i <= 4; i++) {
        vec2 uv = vUv + dir * float(i); float w = exp(-float(i * i) / 9.) * max(0., 1. - abs(viewZ(uv) - z) * 14.);
        sum += texture2D(tAO, uv).r * w; total += w;
      }
      gl_FragColor = vec4(total > 0. ? sum / total : 1.);
    }`)
  // The hovered object is drawn alone as a flat mask; the finish pass turns the mask's edge into a thin white outline.
  const mask = new THREE.WebGLRenderTarget(1, 1, { format: THREE.RedFormat }), OUTLINE = 1
  const flat = new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide, toneMapped: false })
  const res = { value: size }
  flat.onBeforeCompile = s => { // only the parts you can actually see
    s.uniforms.tDepth = tDepth; s.uniforms.res = res
    s.fragmentShader = 'uniform sampler2D tDepth; uniform vec2 res;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', 'if (gl_FragCoord.z > textureLod(tDepth, gl_FragCoord.xy / res, 0.).r + 1e-4) discard;')
  }
  let outlined = null
  // one frame, with its creases darkened, joins the average of the frames before it
  const join = pass({ tColor: { value: beauty.texture }, tAO: { value: a.texture } }, `
    uniform sampler2D tColor, tAO;
    void main() {
      vec4 seen = texture2D(tColor, vUv); vec3 c = min(seen.rgb, vec3(6.)); float ao = texture2D(tAO, vUv).r;
      ao = mix(ao, 1., clamp(dot(c, vec3(.3, .6, .1)) - .55, 0., 1.)); // bright, directly lit or glowing surfaces keep their light
      vec3 warm = mix(vec3(ao), vec3(1.), (1. - ao) * vec3(.16, .09, .05)); // light bouncing inside a crease is warm
      gl_FragColor = vec4(c * mix(vec3(1.), warm, clamp(seen.a, 0., 1.)), seen.a);
    }`)
  Object.assign(join.material, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: 1 })
  // glow: only what is brighter than white, made small, then blurred twice at two sizes
  const pick = pass({ tColor: { value: beauty.texture }, texel: { value: new THREE.Vector2() } }, `
    uniform sampler2D tColor; uniform vec2 texel;
    vec3 over(vec2 o) { vec4 c = texture2D(tColor, vUv + o * texel); return clamp(c.rgb - .95, 0., 4.) * clamp(c.a, 0., 1.); }
    void main() { gl_FragColor = vec4((over(vec2(-1.)) + over(vec2(1., -1.)) + over(vec2(-1., 1.)) + over(vec2(1.))) / 4., 1.); }`)
  const soften = pass({ tColor: { value: null }, dir: { value: new THREE.Vector2() } }, `
    uniform sampler2D tColor; uniform vec2 dir;
    void main() { vec3 c = vec3(0.); float all = 0.; for (int i = -6; i <= 6; i++) { float w = exp(-float(i * i) / 12.); c += texture2D(tColor, vUv + dir * float(i)).rgb * w; all += w; } gl_FragColor = vec4(c / all, 1.); }`)
  const finish = pass({ tMask: { value: mask.texture }, outline: { value: 0 }, texel: { value: new THREE.Vector2() }, tColor: { value: sum.texture }, near: { value: glow[0].texture }, far: { value: glow[2].texture }, exposure: { value: 1.12 } }, `
    uniform sampler2D tColor, tMask, near, far; uniform float exposure, outline; uniform vec2 texel;
    vec3 neutral(vec3 c) { // Khronos neutral: keeps logo colours true
      float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o;
      float peak = max(c.r, max(c.g, c.b)); if (peak < .76) return c;
      float d = .24, np = 1. - d * d / (peak + d - .76); c *= np / peak;
      return mix(c, vec3(np), 1. - 1. / (.15 * (peak - np) + 1.));
    }
    void main() {
      vec4 seen = texture2D(tColor, vUv); vec3 c = seen.rgb + texture2D(near, vUv).rgb * .22 + texture2D(far, vUv).rgb * .3;
      vec2 q = vUv - .5; c *= 1. - dot(q, q) * .42;
      c = mix(seen.rgb, neutral(c * exposure * vec3(.955, 1., 1.1)), clamp(seen.a, 0., 1.)); // alpha 0 marks a screen, shown exactly as painted
      c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
      if (outline > 0.) {
        float here = texture2D(tMask, vUv).r, edge = 0.;
        for (int i = 0; i < 12; i++) { float t = float(i) * .5236; edge += texture2D(tMask, vUv + vec2(cos(t), sin(t)) * texel * outline).r; }
        c = mix(c, vec3(1.), max(0., smoothstep(0., .35, edge / 12.) - here) * .85 + here * .035);
      }
      c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 170.;
      gl_FragColor = vec4(c, 1.);
    }`)
  const draw = (quad, target) => { renderer.setRenderTarget(target); quad.render(renderer) }

  // where in the pixel each averaged frame looks: Halton's sequence, which spreads evenly however early it stops
  const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b) } return r }
  let frame = 0

  return {
    get frames() { return frame }, // how many are in the average so far
    again(keep = 0) { frame = Math.min(frame, keep) }, // something changed: start over, or keep a little of the past for a tiny change
    target: beauty, exposure: finish.material.uniforms.exposure,
    resize() {
      renderer.getDrawingBufferSize(size); beauty.setSize(size.x, size.y); mask.setSize(size.x, size.y); finish.material.uniforms.texel.value.set(1 / size.x, 1 / size.y)
      const w = Math.ceil(size.x / 2), h = Math.ceil(size.y / 2); a.setSize(w, h); b.setSize(w, h); sum.setSize(size.x, size.y); frame = 0
      glow.forEach((g, i) => { const k = i < 2 ? 4 : 16; g.setSize(Math.ceil(size.x / k), Math.ceil(size.y / k)) }); pick.material.uniforms.texel.value.set(1 / size.x, 1 / size.y)
      shade.material.uniforms.texel.value.set(1 / w, 1 / h)
    },
    outline(object) {
      outlined?.traverse(o => o.layers.disable(OUTLINE)); object?.traverse(o => o.layers.enable(OUTLINE)); outlined = object
    },
    render(scene, camera) {
      if (frame) camera.setViewOffset(size.x, size.y, halton(frame, 2) - 0.5, halton(frame, 3) - 0.5, size.x, size.y); else camera.clearViewOffset()
      renderer.setRenderTarget(beauty); renderer.render(scene, camera)
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), { texel, proj } = shade.material.uniforms, u = blur.material.uniforms
      clip.value.set(camera.near, camera.far); proj.value.set(t * camera.aspect, t); shade.material.uniforms.turn.value = frame * 0.618
      draw(shade, a)
      u.tAO.value = a.texture; u.dir.value.set(texel.value.x, 0); draw(blur, b)
      u.tAO.value = b.texture; u.dir.value.set(0, texel.value.y); draw(blur, a)
      join.material.blendAlpha = 1 / ++frame; const { autoClear } = renderer; renderer.autoClear = false; draw(join, sum); renderer.autoClear = autoClear
      draw(pick, glow[0])
      for (const [i, k] of [[0, 4], [2, 16]]) {
        soften.material.uniforms.tColor.value = glow[0].texture; soften.material.uniforms.dir.value.set(k / size.x, 0); draw(soften, glow[i + 1])
        soften.material.uniforms.tColor.value = glow[i + 1].texture; soften.material.uniforms.dir.value.set(0, k / size.y); draw(soften, glow[i])
      }
      camera.clearViewOffset()
      if (outlined) {
        const { background } = scene; scene.background = null; scene.overrideMaterial = flat; camera.layers.set(OUTLINE)
        renderer.setRenderTarget(mask); renderer.render(scene, camera)
        scene.background = background; scene.overrideMaterial = null; camera.layers.set(0)
      }
      finish.material.uniforms.outline.value = outlined ? 1.6 * renderer.getPixelRatio() : 0
      draw(finish, null)
    },
  }
}
