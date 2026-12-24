import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector4, type Texture } from "three";

const vertexShader = `
varying vec2 vUv;
varying vec3 vNormalView;
void main() {
  vUv = uv;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = `
uniform sampler2D face;
uniform float seal;
uniform float light;
uniform float time;
uniform vec4 region;
varying vec2 vUv;
varying vec3 vNormalView;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  vec4 color = texture2D(face, vUv);
  if (color.a < 0.5) discard;
  vec2 cell = floor(vUv * vec2(60.0, 80.0));
  float inside = step(region.x, vUv.x) * step(vUv.x, region.z) * step(region.y, vUv.y) * step(vUv.y, region.w);
  float threshold = hash(cell);
  float flicker = hash(cell + floor(time * 9.0) * 7.0);
  vec3 noise = mix(color.rgb, vec3(0.03), step(flicker, 0.52));
  color.rgb = mix(color.rgb, noise, inside * step(threshold, seal));
  float facing = 0.35 + 0.65 * abs(vNormalView.z);
  gl_FragColor = vec4(color.rgb * light * facing, 1.0);
}`;

const NUMBER_REGION = new Vector4(0.06, 0.55, 0.94, 0.78);
const geometry = new PlaneGeometry(1.5, 2);

export class Card extends Mesh<PlaneGeometry, ShaderMaterial> {
  constructor(face: Texture) {
    super(
      geometry,
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        side: DoubleSide,
        uniforms: {
          face: { value: face },
          seal: { value: 0 },
          light: { value: 1 },
          time: { value: 0 },
          region: { value: NUMBER_REGION },
        },
      }),
    );
  }

  set seal(value: number) {
    this.material.uniforms.seal!.value = value;
  }

  set light(value: number) {
    this.material.uniforms.light!.value = value;
    this.visible = value > 0.01;
  }

  set time(value: number) {
    this.material.uniforms.time!.value = value;
  }
}
