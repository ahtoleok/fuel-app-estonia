import { existsSync, mkdirSync } from "node:fs";
import sharp from "sharp";

const BRANDS: Array<{ name: string; slug: string; domain: string }> = [
  { name: "Circle K", slug: "circle-k", domain: "circlek.com" },
  { name: "Neste", slug: "neste", domain: "neste.com" },
  { name: "Alexela", slug: "alexela", domain: "alexela.ee" },
  { name: "Olerex", slug: "olerex", domain: "olerex.ee" },
  { name: "Jetoil", slug: "jetoil", domain: "jetoil.ee" },
  { name: "Elenger", slug: "elenger", domain: "elenger.ee" },
  { name: "Eesti Gaas", slug: "eesti-gaas", domain: "gaas.ee" },
  { name: "Krooning", slug: "krooning", domain: "krooning.ee" },
  { name: "Terminal Oil", slug: "terminal-oil", domain: "terminaloil.ee" },
  { name: "Moya", slug: "moya", domain: "moya.ee" },
];

const TARGET_DIR = "public/brands";
const MAX_BYTES = 80_000; // anything larger is probably a hero image, not a logo

async function tryUrl(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.startsWith("image/")) return null;
    // sharp doesn't read .ico files
    if (ct.includes("x-icon") || ct.includes("vnd.microsoft.icon")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_BYTES) return null;
    return buf;
  } catch {
    return null;
  }
}

async function fetchLogo(domain: string): Promise<{ buf: Buffer; src: string } | null> {
  // 1) icon.horse — usually returns the apple-touch-icon (cleanest brand mark)
  const ih = await tryUrl(`https://icon.horse/icon/${domain}`);
  if (ih) return { buf: ih, src: "icon.horse" };
  // 2) Google's favicon CDN — guaranteed to return *something*
  const g = await tryUrl(`https://www.google.com/s2/favicons?domain=${domain}&sz=256`);
  if (g) return { buf: g, src: "google" };
  return null;
}

async function main() {
  if (!existsSync(TARGET_DIR)) mkdirSync(TARGET_DIR, { recursive: true });

  let saved = 0;
  let failed = 0;

  for (const { name, slug, domain } of BRANDS) {
    const result = await fetchLogo(domain);
    if (!result) {
      console.log(`✗ ${name.padEnd(14)} (${domain}) — no logo found`);
      failed++;
      continue;
    }
    try {
      const png = await sharp(result.buf)
        .resize(256, 256, {
          fit: "contain",
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .png()
        .toBuffer();
      const path = `${TARGET_DIR}/${slug}.png`;
      await sharp(png).toFile(path);
      console.log(
        `✓ ${name.padEnd(14)} → ${path}  (${(png.length / 1024).toFixed(1)} KB, via ${result.src})`,
      );
      saved++;
    } catch (e) {
      console.log(
        `✗ ${name.padEnd(14)} (${domain}) — sharp failed: ${String(e).slice(0, 80)}`,
      );
      failed++;
    }
    await new Promise((r) => setTimeout(r, 150));
  }

  console.log(`\nDone. Saved: ${saved}, failed: ${failed}`);
  if (saved > 0) {
    console.log(
      "Inspect public/brands/ — if any look poor, replace with a hand-picked PNG from the brand's press kit (same filename).",
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
