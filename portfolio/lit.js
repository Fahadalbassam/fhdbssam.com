// How the room's light reaches a surface. Bounced light and shadows come ready-made from the light picture (light-map.js).
// What still depends on where you stand is added here: shine from the lamps, reflections, and the relief of wood, cloth and plaster.
import * as THREE from 'three'

export const HEART = new THREE.Vector3(-0.1, 1.35, 0.1) // where the reflection of the room is photographed from
// lamps as [position, colour, strength]; the window counts as one
export const LAMPS = [
  [[0.2, 2.17, -0.5], '#ffcf9a', 1], [[2.16, 1.8, -2.08], '#ffc88f', 0.2], [[-2.32, 1.8, 0], '#ffc88f', 0.22], [[0.95, 1.5, -2.0], '#c4d2ff', 0.7],
]
const uniforms = {
  lampAt: { value: LAMPS.map(([p]) => new THREE.Vector3(...p)) }, lampColor: { value: LAMPS.map(([, c, k]) => new THREE.Color(c).multiplyScalar(k)) }, shine: { value: 1.5 },
}
export const strength = { shine: uniforms.shine, picture: { value: 11 } } // picture: the brightest light it holds (6 in light/bake.py), then exposed a little brighter

const PARS = `
#include <lights_physical_pars_fragment>
uniform vec3 lampAt[ ${LAMPS.length} ], lampColor[ ${LAMPS.length} ]; uniform float shine;
float heldBack = 1.;`
// Reflections are moved to match the walls (box projection), so the floor shows the window where the window really is.
const REFLECT = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
  'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
      vec3 from = cameraPosition - vViewPosition * mat3( viewMatrix ), way = sign( reflectVec ) * max( abs( reflectVec ), 1e-4 );
      vec3 far = ( sign( way ) * vec3( 2.5, 1.4, 2.3 ) + vec3( 0., 1.4, 0. ) - from ) / way;
      reflectVec = normalize( from + way * max( min( far.x, min( far.y, far.z ) ), 0.05 ) - vec3( ${HEART.toArray().map(n => n.toFixed(3))} ) );`)
const LIGHT = `
#include <lights_fragment_begin>
vec3 kept = texture2D( lightMap, vLightMapUv ).rgb * lightMapIntensity;
{
  #ifdef USE_NORMALMAP_TANGENTSPACE
    vec3 smoothN = nonPerturbedNormal;
  #else
    vec3 smoothN = geometryNormal;
  #endif
  float rough = 0., flatLit = 0., all = 0.; vec3 open = vec3( 0. ), glint = vec3( 0. );
  for ( int i = 0; i < ${LAMPS.length}; i ++ ) {
    vec3 to = ( viewMatrix * vec4( lampAt[ i ], 1. ) ).xyz - geometryPosition; float d2 = dot( to, to ); to *= inversesqrt( d2 );
    vec3 power = lampColor[ i ] / max( d2, 0.02 ); float k = power.g, facing = saturate( dot( smoothN, to ) );
    rough += k * saturate( dot( geometryNormal, to ) ); flatLit += k * facing; all += k; open += power * facing;
    ReflectedLight one = ReflectedLight( vec3( 0. ), vec3( 0. ), vec3( 0. ), vec3( 0. ) ); IncidentLight ray; ray.color = power; ray.direction = to; ray.visible = true;
    RE_Direct( ray, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, one ); glint += one.directSpecular;
  }
  float bright = dot( kept, vec3( .3, .6, .1 ) );
  kept *= clamp( ( rough + all * .3 ) / ( flatLit + all * .3 ), .35, 1.8 ); // relief
  reflectedLight.directSpecular += glint * shine * smoothstep( .3, 1., bright / ( dot( open, vec3( .3, .6, .1 ) ) * PI + .02 ) ); // no shine where the lamp is hidden
  heldBack = clamp( bright * 1.6, .12, 1. ); // dark corners do not reflect a bright room
}`
const GATHER = `
irradiance += kept;
radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * heldBack;
#ifdef USE_CLEARCOAT
  clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * heldBack;
#endif`

export function takeLight(m, map) {
  if (m.lightMap) return
  m.lightMap = map; m.lightMapIntensity = strength.picture.value
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms)
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', PARS).replace('#include <envmap_physical_pars_fragment>', REFLECT).replace('#include <lights_fragment_begin>', LIGHT).replace('#include <lights_fragment_maps>', GATHER)
  }
  m.customProgramCacheKey = () => 'kept-light'
}
// for things that light up, move or are see-through: no light picture, but the same true reflections
export function reflectRoom(m) {
  if (m.lightMap || !m.isMeshStandardMaterial) return
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', REFLECT) }
  m.customProgramCacheKey = () => 'room-reflection'
}
