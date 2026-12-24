import {
  BoxGeometry,
  Color,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PointLight,
} from "three";
import { COLORS } from "@/lib/brand";

const WIDTH = 6.4;
const DEPTH = 3.2;
const HEIGHT = 1.9;
const WALL = 0.08;

export class SealBox extends Group {
  private readonly body = new Group();
  private readonly lid = new Group();
  private readonly glow = new PointLight(COLORS.client, 0, 9, 1.6);
  private readonly edge = new LineBasicMaterial({ color: COLORS.client, transparent: true });
  private readonly shell = new MeshStandardMaterial({ color: "#2a2421", roughness: 0.7 });

  constructor() {
    super();
    const half = HEIGHT / 2;
    this.body.add(
      this.slab(WIDTH, WALL, DEPTH, 0, -half, 0),
      this.slab(WIDTH, HEIGHT, WALL, 0, 0, -DEPTH / 2),
      this.slab(WIDTH, HEIGHT, WALL, 0, 0, DEPTH / 2),
      this.slab(WALL, HEIGHT, DEPTH, -WIDTH / 2, 0, 0),
      this.slab(WALL, HEIGHT, DEPTH, WIDTH / 2, 0, 0),
    );
    this.lid.position.set(0, half, -DEPTH / 2);
    this.lid.add(this.slab(WIDTH + 0.1, WALL * 1.4, DEPTH + 0.1, 0, 0, DEPTH / 2));
    this.glow.position.set(0, 0.2, 0);
    this.body.add(this.lid);
    this.add(this.body, this.glow);
  }

  set shown(value: boolean) {
    this.body.visible = value;
  }

  set open(value: number) {
    this.lid.rotation.x = -value * 1.95;
  }

  heat(value: number, time: number) {
    const pulse = 0.85 + Math.sin(time * 5.2) * 0.15;
    this.glow.intensity = value * 60 * pulse;
    this.edge.color.set(COLORS.client).lerp(new Color("#ffffff"), value * 0.4 * pulse);
  }

  private slab(width: number, height: number, depth: number, x: number, y: number, z: number) {
    const geometry = new BoxGeometry(width, height, depth);
    const mesh = new Mesh(geometry, this.shell);
    mesh.add(new LineSegments(new EdgesGeometry(geometry), this.edge));
    mesh.position.set(x, y, z);
    return mesh;
  }
}
