import { CanvasTexture, SRGBColorSpace } from "three";
import { COLORS, FONT } from "@/lib/brand";

export const CARD_WIDTH = 480;
export const CARD_HEIGHT = 640;

type Paint = (context: CanvasRenderingContext2D) => void;

const texture = (paint: Paint) => {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const context = canvas.getContext("2d")!;
  paint(context);
  const result = new CanvasTexture(canvas);
  result.colorSpace = SRGBColorSpace;
  result.anisotropy = 4;
  return result;
};

const panel = (context: CanvasRenderingContext2D, background: string) => {
  context.fillStyle = background;
  context.beginPath();
  context.roundRect(0, 0, CARD_WIDTH, CARD_HEIGHT, 44);
  context.fill();
};

const type = (context: CanvasRenderingContext2D, size: number, weight: number, stretch: CanvasFontStretch = "normal") => {
  context.font = `${weight} ${size}px ${FONT}`;
  context.fontStretch = stretch;
  context.textBaseline = "alphabetic";
};

const lines = (context: CanvasRenderingContext2D, text: string[], x: number, y: number, leading: number) =>
  text.forEach((line, index) => context.fillText(line, x, y + index * leading));

export const limitCard = (owner: string, ending: string[], amount: string, background: string) =>
  texture((context) => {
    panel(context, background);
    context.fillStyle = COLORS.ink;
    type(context, 30, 560);
    context.fillText(owner, 40, 72);
    type(context, 50, 660);
    lines(context, ending, 40, 470, 54);
    type(context, 116, 720, "expanded");
    context.fillText(amount, 34, 268, CARD_WIDTH - 72);
  });

export const verdictCard = () =>
  texture((context) => {
    panel(context, COLORS.bone);
    context.fillStyle = COLORS.ink;
    type(context, 30, 560);
    context.fillText("Both sides get", 40, 72);
    type(context, 84, 720, "expanded");
    lines(context, ["Fix", "and", "finish"], 36, 190, 84);
    type(context, 30, 560);
    lines(context, ["No limit was opened."], 40, 584, 40);
  });

export const handleCard = (label: string, value: string, tint: string) =>
  texture((context) => {
    panel(context, "#3a3532");
    context.fillStyle = tint;
    type(context, 30, 560);
    context.fillText(label, 40, 72);
    type(context, 54, 500);
    const rows = value.match(/.{1,11}/g) ?? [];
    rows.forEach((row, index) => {
      context.globalAlpha = 1 - index * 0.11;
      context.fillText(row, 38, 210 + index * 66, CARD_WIDTH - 76);
    });
    context.globalAlpha = 1;
  });
