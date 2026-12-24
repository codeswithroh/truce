const revive = (_key: string, value: unknown) =>
  typeof value === "string" && /^#\d+$/.test(value) ? BigInt(value.slice(1)) : value;

const flatten = (_key: string, value: unknown) => (typeof value === "bigint" ? `#${value}` : value);

export const load = <Value>(key: string, fallback: Value): Value => {
  if (typeof window === "undefined") return fallback;
  const raw = window.localStorage.getItem(`truce:${key}`);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw, revive) as Value;
  } catch {
    return fallback;
  }
};

export const save = (key: string, value: unknown) =>
  window.localStorage.setItem(`truce:${key}`, JSON.stringify(value, flatten));
