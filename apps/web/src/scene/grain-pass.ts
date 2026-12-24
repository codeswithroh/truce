import {
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  HalfFloatType,
  type Camera,
  type WebGLRenderer,
} from "three";

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const fragmentShader = `
uniform sampler2D frame;
uniform vec2 resolution;
uniform float time;
uniform float amount;
uniform float cell;
uniform float vignette;
varying vec2 vUv;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  vec2 pixel = floor(vUv * resolution / cell);
  vec2 snapped = (pixel + 0.5) * cell / resolution;
  vec4 source = texture2D(frame, mix(vUv, snapped, 0.6));
  vec3 color = source.rgb;
  float light = clamp(dot(color, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
  float tick = floor(time * 14.0);
  float noise = hash(pixel + tick * 17.0) * 0.45 + hash(pixel * 1.7 + 91.0) * 0.55;
  float shaped = pow(light, 0.85);
  float dots = smoothstep(noise - 0.1, noise + 0.24, shaped * 1.18) * smoothstep(0.012, 0.06, light);
  vec3 hue = color / max(light, 0.001);
  vec3 stippled = hue * dots * mix(0.55, 1.0, shaped);
  vec3 result = mix(color, stippled, amount);
  float edge = smoothstep(1.15, 0.35, length((vUv - 0.5) * vec2(1.25, 1.0)) * 1.35);
  result *= mix(1.0, edge, vignette);
  result += hash(pixel + tick) * 0.0035;
  gl_FragColor = vec4(pow(max(result, 0.0), vec3(1.0 / 2.2)), 1.0);
}`;

export class GrainPass {
  private readonly target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 2 });
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly scene = new Scene();
  readonly uniforms = {
    frame: { value: this.target.texture },
    resolution: { value: new Vector2(1, 1) },
    time: { value: 0 },
    amount: { value: 1 },
    cell: { value: 2 },
    vignette: { value: 1 },
  };

  constructor() {
    this.scene.add(
      new Mesh(
        new PlaneGeometry(2, 2),
        new ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.uniforms, depthTest: false }),
      ),
    );
  }

  resize(width: number, height: number, ratio: number) {
    this.target.setSize(width * ratio, height * ratio);
    this.uniforms.resolution.value.set(width * ratio, height * ratio);
    this.uniforms.cell.value = Math.max(1.4, 1.25 * ratio);
  }

  render(renderer: WebGLRenderer, scene: Scene, camera: Camera, time: number) {
    this.uniforms.time.value = time;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.target.dispose();
  }
}
