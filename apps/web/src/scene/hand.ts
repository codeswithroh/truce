import {
  Color,
  CylinderGeometry,
  Euler,
  Group,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SkinnedMesh,
  Vector3,
  type Object3D,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";

type FingerPose = readonly [knuckle: number, middle: number, tip: number, splay: number];
type ThumbPose = readonly [pitch: number, yaw: number, roll: number, middle: number, tip: number];

export interface HandPose {
  thumb: ThumbPose;
  index: FingerPose;
  middle: FingerPose;
  ring: FingerPose;
  pinky: FingerPose;
}

export type PoseName = "reach" | "offer" | "clasp" | "open";

const FINGERS = ["index", "middle", "ring", "pinky"] as const;
const DEGREES = Math.PI / 180;

export const POSES: Record<PoseName, HandPose> = {
  reach: {
    thumb: [6, 0, 0, 12, 14],
    index: [4, 10, 6, 0],
    middle: [26, 28, 14, 0],
    ring: [38, 36, 18, 0],
    pinky: [42, 34, 18, 0],
  },
  offer: {
    thumb: [-6, -8, 0, 4, 8],
    index: [14, 16, 10, 0],
    middle: [20, 22, 12, 0],
    ring: [28, 26, 14, 0],
    pinky: [24, 24, 12, 0],
  },
  open: {
    thumb: [-10, -14, 0, 0, 4],
    index: [0, 4, 4, 5],
    middle: [3, 6, 4, 0],
    ring: [6, 8, 5, -4],
    pinky: [8, 10, 6, -9],
  },
  clasp: {
    thumb: [4, -6, 0, 22, 22],
    index: [26, 26, 14, 2],
    middle: [30, 32, 16, 0],
    ring: [32, 34, 18, 0],
    pinky: [30, 32, 18, -2],
  },
};

const fingerJoints = (finger: string) =>
  ["metacarpal", "phalanx-proximal", "phalanx-intermediate", "phalanx-distal", "tip"].map(
    (part) => `${finger}-finger-${part}`,
  );

const THUMB_JOINTS = ["thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip"];

const MODEL_TO_SCENE = new Matrix4().makeBasis(
  new Vector3(0, 0, 1),
  new Vector3(-1, 0, 0),
  new Vector3(0, -1, 0),
);

export const HAND_SCALE = 16;

interface Joint {
  bone: Object3D;
  rest: Quaternion;
}

const turn = new Quaternion();
const angles = new Euler();

export class Hand extends Group {
  readonly skin = new MeshStandardMaterial({ color: "#f3eee6", roughness: 0.62, metalness: 0 });
  private readonly joints = new Map<string, Joint>();
  private from: HandPose = POSES.reach;
  private to: HandPose = POSES.reach;
  private mix = 0;

  constructor(source: Object3D, sleeveColor: string, mirrored: boolean) {
    super();
    const model = clone(source);
    model.updateMatrixWorld(true);
    this.linkBones(model);
    model.traverse((child) => {
      if (!(child instanceof SkinnedMesh)) return;
      child.material = this.skin;
      child.frustumCulled = false;
    });

    const anchor = new Group();
    model.position.set(-0.026, 0, -0.006);
    anchor.add(model, ...this.dress(sleeveColor));
    anchor.applyMatrix4(MODEL_TO_SCENE);
    anchor.scale.setScalar(HAND_SCALE);
    const facing = new Group();
    facing.rotation.y = mirrored ? Math.PI : 0;
    facing.add(anchor);
    this.add(facing);
  }

  pose(from: PoseName, to: PoseName, mix: number) {
    this.from = POSES[from];
    this.to = POSES[to];
    this.mix = mix;
  }

  tick(time: number, phase: number) {
    const breathe = (offset: number) => Math.sin(time * 0.9 + phase + offset) * 1.8 * (1 - this.mix * 0.7);
    FINGERS.forEach((finger, order) => {
      const [, knuckle, middle, tip] = fingerJoints(finger);
      const [curl, bend, end, splay] = this.blend(this.from[finger], this.to[finger]);
      this.bend(knuckle!, curl! + breathe(order * 0.6), splay!);
      this.bend(middle!, bend! + breathe(order * 0.6 + 0.5));
      this.bend(tip!, end!);
    });
    const [pitch, yaw, roll, middle, tip] = this.blend(this.from.thumb, this.to.thumb);
    this.bend(THUMB_JOINTS[0]!, pitch! + breathe(2.4) * 0.5, yaw, roll);
    this.bend(THUMB_JOINTS[1]!, middle!);
    this.bend(THUMB_JOINTS[2]!, tip!);
  }

  private blend(from: readonly number[], to: readonly number[]): number[] {
    return from.map((value, index) => MathUtils.lerp(value, to[index]!, this.mix));
  }

  private bend(name: string, curl: number, splay = 0, roll = 0) {
    const joint = this.joints.get(name)!;
    turn.setFromEuler(angles.set(-curl * DEGREES, splay * DEGREES, roll * DEGREES));
    joint.bone.quaternion.copy(joint.rest).multiply(turn);
  }

  private linkBones(model: Object3D) {
    const chains = [...FINGERS.map(fingerJoints), THUMB_JOINTS];
    const find = (name: string) => model.getObjectByName(name)!;
    chains.forEach((chain) =>
      chain.reduce((parent, name) => {
        parent.attach(find(name));
        return find(name);
      }, find("wrist")),
    );
    chains.flat().forEach((name) => {
      const bone = find(name);
      this.joints.set(name, { bone, rest: bone.quaternion.clone() });
    });
  }

  private dress(sleeveColor: string): Mesh[] {
    const tube = (top: number, bottom: number, length: number, y: number, color: string) => {
      const geometry = new CylinderGeometry(bottom, top, length, 48, 1, true);
      const mesh = new Mesh(
        geometry,
        new MeshStandardMaterial({ color: new Color(color), roughness: 0.9 }),
      );
      mesh.position.set(0, y + length / 2, 0.004);
      mesh.scale.x = 0.74;
      return mesh;
    };
    return [tube(0.037, 0.039, 0.032, 0.056, "#ffffff"), tube(0.043, 0.075, 0.6, 0.074, sleeveColor)];
  }
}
