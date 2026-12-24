import {
  Color,
  DirectionalLight,
  Group,
  LinearSRGBColorSpace,
  MathUtils,
  PerspectiveCamera,
  PointLight,
  Scene,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { COLORS } from "@/lib/brand";
import { PROOF_DEAL } from "@/lib/testnet-proof";
import { Card } from "./card";
import { handleCard, limitCard, verdictCard } from "./card-textures";
import { GrainPass } from "./grain-pass";
import { Hand } from "./hand";
import { SealBox } from "./seal-box";

export interface StageState {
  reveal: number;
  gap: number;
  clasp: number;
  hands: number;
  arrive: number;
  seal: number;
  drop: number;
  lid: number;
  heat: number;
  verdict: number;
  sink: number;
  fan: number;
  scatter: number;
  spin: number;
}

export const initialState = (): StageState => ({
  reveal: 0,
  gap: 1,
  clasp: 0,
  hands: 1,
  arrive: 0,
  seal: 0,
  drop: 0,
  lid: 1,
  heat: 0,
  verdict: 0,
  sink: 1,
  fan: 0,
  scatter: 0,
  spin: 0,
});

const { lerp, smoothstep, clamp } = MathUtils;

const ENDINGS = [["Client keeps", "the work"], ["Freelancer", "keeps it"], ["Fix and", "finish"]];
const LIMITS = { client: ["$2,600", "$400", "$3,400"], freelancer: ["$2,900", "$700", "$2,700"] };
const CLUSTER_SIZE = 16;

const stagger = (progress: number, index: number, count: number, overlap = 0.55) => {
  const span = 1 / (1 + (count - 1) * (1 - overlap));
  return clamp((progress - index * span * (1 - overlap)) / span, 0, 1);
};

const easeInOut = (value: number) => smoothstep(value, 0, 1);

export class Stage {
  readonly state = initialState();
  readonly pointer = { x: 0, y: 0 };
  drag = 0;

  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1, 0.1, 80);
  private readonly grain = new GrainPass();
  private readonly hands = new Group();
  private readonly spark = new PointLight(COLORS.client, 0, 5, 2);
  private readonly box = new SealBox();
  private readonly limits: Card[] = [];
  private readonly cluster = new Group();
  private readonly handles: Card[] = [];
  private verdict!: Card;
  private left!: Hand;
  private right!: Hand;
  private readonly eased = { x: 0, y: 0 };
  private wide = 1;
  private frame = 0;
  private last = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.scene.background = new Color("#030202");
    const key = new DirectionalLight("#fff3e4", 3.3);
    key.position.set(-1.5, 5, 3);
    const fill = new DirectionalLight("#cfd8ff", 0.45);
    fill.position.set(3, -3, 4);
    this.scene.add(key, fill, this.hands, this.spark, this.box, this.cluster);
  }

  async load(onProgress: (value: number) => void) {
    const model = await new GLTFLoader().loadAsync("/models/hand.glb", (event) =>
      onProgress(event.total ? (event.loaded / event.total) * 0.7 : 0.4),
    );
    this.left = new Hand(model.scene, "#1a1512", false);
    this.right = new Hand(model.scene, "#12141c", true);
    this.hands.add(this.left, this.right);
    await document.fonts.ready;
    onProgress(0.85);
    this.buildCards();
    onProgress(1);
  }

  resize(width: number, height: number) {
    const ratio = Math.min(window.devicePixelRatio, width < 800 ? 2 : 1.5);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.grain.resize(width, height, ratio);
    this.camera.aspect = width / height;
    this.wide = clamp(this.camera.aspect / 1.6, 0.42, 1.12);
    this.camera.updateProjectionMatrix();
  }

  warm() {
    const resting = { ...this.state };
    const everything = { hands: 1, arrive: 1, fan: 1, verdict: 0.5, sink: 0 };
    [0, 1].forEach((scatter) => {
      Object.assign(this.state, everything, { scatter });
      this.draw(0);
    });
    Object.assign(this.state, resting);
  }

  start() {
    const loop = (now: number) => {
      this.frame = requestAnimationFrame(loop);
      this.draw(now / 1000);
    };
    this.frame = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.frame);
  }

  dispose() {
    this.stop();
    this.grain.dispose();
    this.renderer.dispose();
  }

  draw(time: number) {
    const delta = Math.min(time - this.last, 0.1);
    this.last = time;
    this.eased.x = MathUtils.damp(this.eased.x, this.pointer.x, 4, delta);
    this.eased.y = MathUtils.damp(this.eased.y, this.pointer.y, 4, delta);
    this.placeCamera();
    this.placeHands(time);
    this.placeBox(time);
    this.placeCluster(time);
    this.grain.uniforms.amount.value = lerp(1, 0.32, Math.max(this.state.arrive, this.state.fan) * (1 - this.state.hands));
    this.grain.render(this.renderer, this.scene, this.camera, time);
  }

  private buildCards() {
    (["client", "freelancer"] as const).forEach((side) =>
      ENDINGS.forEach((ending, index) => {
        const owner = side === "client" ? "Client pays up to" : "Freelancer takes";
        this.limits.push(new Card(limitCard(owner, ending, LIMITS[side][index]!, COLORS[side])));
      }),
    );
    this.verdict = new Card(verdictCard());
    this.scene.add(...this.limits, this.verdict);
    const tints = [COLORS.bone, COLORS.client, COLORS.freelancer];
    const faces = PROOF_DEAL.handles.map(({ label, value }, index) =>
      handleCard(label, value, tints[index < 2 ? 0 : index < 5 ? 1 : 2]!),
    );
    for (let index = 0; index < CLUSTER_SIZE; index += 1) {
      const card = new Card(faces[index % faces.length]!);
      this.handles.push(card);
      this.cluster.add(card);
    }
  }

  private placeCamera() {
    const { reveal } = this.state;
    const close = 1 - easeInOut(reveal);
    const distance = lerp(9.4, 3.1, close) / Math.sqrt(this.wide);
    this.camera.position.set(this.eased.x * 0.35, this.eased.y * 0.22 + close * -0.3, distance);
    this.camera.lookAt(0, close * -0.55, 0);
  }

  private placeHands(time: number) {
    const { gap, clasp, hands } = this.state;
    this.hands.visible = hands > 0.01;
    if (!this.hands.visible) return;
    const grip = easeInOut(clasp);
    const reach = lerp(2.34, 4.6, clamp(gap - 1, 0, 1.4));
    const spread = lerp(reach, 0.86, grip);
    const drift = Math.sin(time * 0.7) * 0.03 * (1 - grip);
    const shake = Math.sin(time * 3.1) * 0.05 * smoothstep(clasp, 0.92, 1);
    const lift = lerp(-0.98, -0.72, grip) + shake;
    this.hands.position.set(0, lift + clamp(1 - this.wide, 0, 0.6) * 0.8 - (1 - hands) * 5, 0);
    this.hands.scale.setScalar(lerp(1.12, 1.14, grip));
    this.left.position.set(-spread + this.eased.x * 0.06, -0.14 + drift + this.eased.y * 0.05, lerp(0, 0.24, grip));
    this.right.position.set(spread + this.eased.x * 0.06, 0.12 - drift + this.eased.y * 0.05, lerp(0, -0.24, grip));
    this.left.rotation.set(lerp(0.62, 0, grip), this.eased.x * 0.08, lerp(0.07, 0, grip));
    this.right.rotation.set(lerp(-0.12, 0, grip), this.eased.x * 0.08, lerp(-0.06, 0, grip));
    this.left.pose("offer", "clasp", grip);
    this.right.pose("reach", "clasp", grip);
    this.left.tick(time, 0);
    this.right.tick(time, 2);
    const closeness = smoothstep(1.35 - gap, 0, 0.6) * (1 - grip);
    this.spark.position.set(0, lift - 0.02, 0.35);
    this.spark.intensity = closeness * (2.4 + Math.sin(time * 6) * 0.5) * hands;
  }

  private placeBox(time: number) {
    const { arrive, seal, drop, lid, heat, verdict, sink } = this.state;
    const boxY = lerp(-2.05, -7, sink);
    this.box.shown = sink < 0.98;
    this.box.position.set(0, boxY, -0.6);
    this.box.rotation.set(0.34, this.eased.x * 0.06 + Math.sin(time * 38) * 0.004 * heat, 0);
    this.box.scale.setScalar(clamp(this.wide, 0.45, 1));
    this.box.open = lid;
    this.box.heat(heat, time);
    this.limits.forEach((card, index) => {
      const entry = easeInOut(stagger(arrive, index, 6));
      const fall = easeInOut(stagger(drop, index, 6, 0.6));
      const slot = index - 2.5;
      const arcX = slot * 1.24 * this.wide;
      const arcY = 1.32 - slot * slot * 0.1;
      const hover = Math.sin(time * 0.9 + index * 1.3) * 0.07;
      card.position.set(
        lerp(arcX, slot * 0.72 * clamp(this.wide, 0.45, 1), fall),
        lerp(lerp(6, arcY, entry) + hover * (1 - fall), boxY - 0.1, fall),
        lerp(0, -0.6 + (index % 2) * 0.3, fall),
      );
      card.rotation.set(
        lerp(this.eased.y * 0.2, -0.5, fall),
        lerp(this.eased.x * 0.25 + Math.sin(time * 0.6 + index) * 0.08, 0, fall),
        lerp(-slot * 0.09, slot * 0.14, fall),
      );
      card.scale.setScalar(lerp(0.66, 0.5, fall) * lerp(0.62, 1, clamp(this.wide, 0, 1)));
      card.time = time;
      card.seal = stagger(seal, index, 6);
      card.light = entry * (1 - smoothstep(fall, 0.86, 1));
    });
    const rise = easeInOut(verdict);
    this.verdict.light = smoothstep(verdict, 0.05, 0.3) * (1 - smoothstep(sink, 0.3, 1));
    this.verdict.position.set(0, lerp(boxY + 0.3, 0.72, rise) + Math.sin(time) * 0.04, lerp(-0.6, 0.9, rise));
    this.verdict.rotation.set(this.eased.y * 0.15, lerp(-1.1, 0, rise) + this.eased.x * 0.25, 0);
    this.verdict.scale.setScalar(lerp(0.5, 0.92, rise));
  }

  private placeCluster(time: number) {
    const { fan, scatter, spin } = this.state;
    this.cluster.visible = fan > 0.01;
    if (!this.cluster.visible) return;
    const loose = easeInOut(scatter);
    this.cluster.rotation.y = loose * (spin * Math.PI * 1.6 + time * 0.12 + this.drag);
    this.cluster.position.y = lerp(-0.15, 0.1, loose);
    this.handles.forEach((card, index) => {
      const entry = easeInOut(stagger(fan, index % 5, 5));
      const slot = (index % 5) - 2;
      const lead = index < 5 ? 1 : 0;
      const angle = (index / CLUSTER_SIZE) * Math.PI * 2 * 3;
      const height = lerp(-2.4, 1.35, index / (CLUSTER_SIZE - 1));
      const radius = (1.7 + (index % 3) * 0.75) * clamp(this.wide, 0.62, 1);
      card.position.set(
        lerp(slot * 1.5 * this.wide, Math.sin(angle) * radius, loose),
        lerp(lerp(-6, slot * slot * -0.12, entry), height, loose),
        lerp(-Math.abs(slot) * 0.1 - (1 - lead) * 0.5, Math.cos(angle) * radius, loose),
      );
      card.rotation.set(0, -this.cluster.rotation.y + Math.sin(angle + time * 0.4) * 0.35 * loose, lerp(-slot * 0.08, 0, loose));
      card.scale.setScalar(lerp(0.92, 0.62, loose));
      card.time = time;
      const { x, z } = card.position;
      const turnedZ = z * Math.cos(this.cluster.rotation.y) - x * Math.sin(this.cluster.rotation.y);
      const depth = clamp((turnedZ + 3.4) / 5, 0.16, 1);
      card.light = lerp(entry * lead, depth, loose) * smoothstep(fan, 0, 0.2);
    });
  }
}
