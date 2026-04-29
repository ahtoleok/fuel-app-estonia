type BrandStyle = { bg: string; text: string };
type BrandHex = { bg: string; text: string };

const STYLES: Record<string, BrandStyle> = {
  "circle k": { bg: "bg-red-600", text: "text-yellow-300" },
  neste: { bg: "bg-yellow-300", text: "text-red-700" },
  alexela: { bg: "bg-emerald-700", text: "text-white" },
  "alexela oil": { bg: "bg-emerald-700", text: "text-white" },
  olerex: { bg: "bg-orange-500", text: "text-white" },
  elenger: { bg: "bg-sky-600", text: "text-white" },
  krooning: { bg: "bg-amber-500", text: "text-zinc-900" },
  jetoil: { bg: "bg-blue-700", text: "text-white" },
  "terminal oil": { bg: "bg-zinc-800", text: "text-white" },
  "eesti gaas": { bg: "bg-blue-500", text: "text-white" },
  "premium 7": { bg: "bg-purple-600", text: "text-white" },
  moya: { bg: "bg-violet-600", text: "text-white" },
};

// Hex versions for places where Tailwind classes can't reach (Leaflet
// divIcon HTML strings are rendered outside the Tailwind purge).
const HEX: Record<string, BrandHex> = {
  "circle k": { bg: "#dc2626", text: "#fde047" },
  neste: { bg: "#fde047", text: "#b91c1c" },
  alexela: { bg: "#047857", text: "#ffffff" },
  "alexela oil": { bg: "#047857", text: "#ffffff" },
  olerex: { bg: "#f97316", text: "#ffffff" },
  elenger: { bg: "#0284c7", text: "#ffffff" },
  krooning: { bg: "#f59e0b", text: "#18181b" },
  jetoil: { bg: "#1d4ed8", text: "#ffffff" },
  "terminal oil": { bg: "#27272a", text: "#ffffff" },
  "eesti gaas": { bg: "#3b82f6", text: "#ffffff" },
  "premium 7": { bg: "#9333ea", text: "#ffffff" },
  moya: { bg: "#7c3aed", text: "#ffffff" },
};

const FALLBACK: BrandStyle = { bg: "bg-zinc-300", text: "text-zinc-700" };
const FALLBACK_HEX: BrandHex = { bg: "#d4d4d8", text: "#3f3f46" };

/** Map normalized brand → public file slug (only listed if we vendor a logo). */
const LOGO_SLUGS: Record<string, string> = {
  "circle k": "circle-k",
  neste: "neste",
  alexela: "alexela",
  "alexela oil": "alexela",
  olerex: "olerex",
  jetoil: "jetoil",
  elenger: "elenger",
  "eesti gaas": "eesti-gaas",
  krooning: "krooning",
  "terminal oil": "terminal-oil",
  moya: "moya",
};

// Ordered: longer/more specific first so "alexela oil" beats "alexela".
const NAME_PATTERNS: Array<{ key: string; test: RegExp }> = [
  { key: "circle k", test: /\bcircle\s*k\b/i },
  { key: "eesti gaas", test: /\beesti\s*gaas\b/i },
  { key: "alexela oil", test: /\balexela\s*oil\b/i },
  { key: "terminal oil", test: /\bterminal\b/i },
  { key: "alexela", test: /\balexela\b/i },
  { key: "olerex", test: /\bolerex\b/i },
  { key: "neste", test: /\bneste\b/i },
  { key: "jetoil", test: /\bjetoil\b/i },
  { key: "elenger", test: /\belenger\b/i },
  { key: "krooning", test: /\bkrooning\b/i },
  { key: "moya", test: /\bmoya\b/i },
  { key: "premium 7", test: /\bpremium\s*7\b/i },
];

/** Returns the normalized brand key. If the explicit `brand` field is empty
 * or doesn't map to anything we know, falls back to scanning the station
 * name (e.g. "Circle K Kristiine" → "circle k"). Returns null if neither
 * source matches a known brand. */
function resolveBrandKey(
  brand: string | null | undefined,
  name?: string | null,
): string | null {
  const key = brand?.trim().toLowerCase();
  if (key && key in STYLES) return key;
  if (name) {
    for (const { key, test } of NAME_PATTERNS) {
      if (test.test(name)) return key;
    }
  }
  return null;
}

export function getBrandLogoSrc(
  brand: string | null | undefined,
  name?: string | null,
): string | null {
  const key = resolveBrandKey(brand, name);
  if (!key) return null;
  const slug = LOGO_SLUGS[key];
  return slug ? `/brands/${slug}.png` : null;
}

export function getBrandStyle(
  brand: string | null | undefined,
  name?: string | null,
): BrandStyle {
  const key = resolveBrandKey(brand, name);
  return (key ? STYLES[key] : null) ?? FALLBACK;
}

export function getBrandHex(
  brand: string | null | undefined,
  name?: string | null,
): BrandHex {
  const key = resolveBrandKey(brand, name);
  return (key ? HEX[key] : null) ?? FALLBACK_HEX;
}

export function getBrandInitial(
  brand: string | null | undefined,
  name: string,
): string {
  const key = resolveBrandKey(brand, name);
  if (key === "circle k") return "K";
  const source = (brand ?? name).trim();
  if (!source) return "?";
  return source[0].toUpperCase();
}
