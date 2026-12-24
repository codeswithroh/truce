export const COLORS = {
  ink: "#0b0a0a",
  coal: "#161413",
  bone: "#f1ebe1",
  client: "#ff6b3d",
  freelancer: "#9db6ff",
} as const;

export const FONT = '"Mona Sans Variable", system-ui, sans-serif';

export const rgb = (hex: string) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as [number, number, number];
