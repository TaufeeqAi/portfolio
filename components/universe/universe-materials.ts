import { AdditiveBlending, Color, type IUniform, type ShaderMaterialParameters } from "three";

/**
 * Colours and custom shaders for /universe (plan §7b.4). Existing tokens only,
 * plus one alert colour reserved for safety and escalation paths. Colours are
 * three.js Colors, so they're already in the linear working space; shaders end
 * with three's colour-space chunk to write the output space.
 */

export const UNIVERSE_COLOR = {
  bg: new Color("#080c12"),
  surface: new Color("#101923"),
  raised: new Color("#152230"),
  line: new Color("#bed2e2"),
  subtle: new Color("#7c8b9a"),
  text: new Color("#f2f6f8"),
  teal: new Color("#62d6c5"),
  periwinkle: new Color("#8da9ff"),
  /** The single alert colour: escalation paths and the packets that take them. Never decoration. */
  alert: new Color("#f2b45a"),
};

/**
 * Shader time, shared by every universe material by reference: the scene
 * controller writes it once per frame instead of touching each material.
 */
export const sharedTime: IUniform<number> = { value: 0 };

/** Ashima Arts' 3D simplex noise (MIT), for the core's surface and plasma. */
const SIMPLEX = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

export type CoreUniforms = {
  uTime: IUniform<number>;
  uColor: IUniform<Color>;
  uDeep: IUniform<Color>;
  /** Rim brightness. Above 1 it feeds the bloom (full tier only). */
  uRim: IUniform<number>;
  uOpacity: IUniform<number>;
  uDisplace: IUniform<number>;
};

/**
 * The orchestration core: a noise-displaced icosphere with a Fresnel rim and a
 * slow internal flow. No refraction (plan §7b.4). Parameters for a JSX
 * <shaderMaterial args={[…]} />, so the material is reached through a ref.
 */
export function coreMaterialParameters({
  rim,
  displace,
}: {
  rim: number;
  displace: number;
}): ShaderMaterialParameters & { uniforms: CoreUniforms } {
  const uniforms: CoreUniforms = {
    uTime: sharedTime,
    uColor: { value: UNIVERSE_COLOR.teal.clone() },
    uDeep: { value: new Color("#0b1520") },
    uRim: { value: rim },
    uOpacity: { value: 1 },
    uDisplace: { value: displace },
  };
  return {
    uniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uDisplace;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vLocal;
      ${SIMPLEX}
      void main() {
        float wave = snoise(position * 1.7 + vec3(0.0, 0.0, uTime * 0.16));
        vec3 displaced = position + normal * wave * uDisplace;
        vLocal = displaced;
        vNormal = normalize(normalMatrix * normal);
        vec4 view = modelViewMatrix * vec4(displaced, 1.0);
        vView = normalize(-view.xyz);
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uDeep;
      uniform float uRim;
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vLocal;
      ${SIMPLEX}
      void main() {
        float facing = max(dot(normalize(vNormal), normalize(vView)), 0.0);
        float fresnel = pow(1.0 - facing, 2.6);
        float flow = snoise(vLocal * 2.3 + vec3(uTime * 0.11, -uTime * 0.07, uTime * 0.05)) * 0.5 + 0.5;
        vec3 body = mix(uDeep, uColor * 0.32, smoothstep(0.35, 1.0, flow) * 0.8);
        vec3 color = body + uColor * fresnel * uRim;
        gl_FragColor = vec4(color, uOpacity * (0.62 + 0.38 * fresnel));
        #include <colorspace_fragment>
      }
    `,
  };
}

export type HoloUniforms = {
  uTime: IUniform<number>;
  uColor: IUniform<Color>;
  uOpacity: IUniform<number>;
  /** Scanline density per world unit. */
  uScan: IUniform<number>;
};

/**
 * Holographic shells for the stage modules: additive, a Fresnel edge, slow
 * scanlines and a low-frequency shimmer. Nothing flickers faster than once a
 * second (plan §7b.7: no flashing).
 */
export function holoMaterialParameters(
  color: Color,
  opacity = 1,
): ShaderMaterialParameters & { uniforms: HoloUniforms } {
  const uniforms: HoloUniforms = {
    uTime: sharedTime,
    uColor: { value: color.clone() },
    uOpacity: { value: opacity },
    uScan: { value: 26 },
  };
  return {
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(normalMatrix * normal);
        vec4 view = viewMatrix * world;
        vView = normalize(-view.xyz);
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uScan;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vWorld;
      void main() {
        float facing = abs(dot(normalize(vNormal), normalize(vView)));
        float fresnel = pow(1.0 - facing, 1.8);
        float scan = 0.62 + 0.38 * sin(vWorld.y * uScan - uTime * 1.2);
        float shimmer = 0.86 + 0.14 * sin(uTime * 0.6 + vWorld.x * 1.7 + vWorld.z * 1.3);
        float alpha = (0.05 + fresnel * 0.7) * scan * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
        #include <colorspace_fragment>
      }
    `,
  };
}

/** A colour pushed above 1 so the selective bloom picks it up; 1 leaves it as is. */
export function emissive(color: Color, intensity: number) {
  return color.clone().multiplyScalar(intensity);
}
