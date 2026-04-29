import sharp from "sharp";

const SOURCE = "public/logo.png";

async function main() {
  const meta = await sharp(SOURCE).metadata();
  console.log(`Source logo: ${meta.width} × ${meta.height}`);

  // Square icons fitted on white background (preserves the wordmark).
  for (const size of [192, 512]) {
    await sharp(SOURCE)
      .resize(size, size, {
        fit: "contain",
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      })
      .png()
      .toFile(`public/icon-${size}.png`);
    console.log(`✓ public/icon-${size}.png`);
  }

  // Maskable icon: brand-green background with safe area padding so the
  // OS can crop to a circle/squircle without losing the logo.
  await sharp(SOURCE)
    .resize(360, 360, {
      fit: "contain",
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    })
    .extend({
      top: 76,
      bottom: 76,
      left: 76,
      right: 76,
      background: { r: 16, g: 185, b: 129, alpha: 1 },
    })
    .png()
    .toFile("public/icon-maskable-512.png");
  console.log("✓ public/icon-maskable-512.png");

  // Apple touch icon (180x180 is iOS standard)
  await sharp(SOURCE)
    .resize(180, 180, {
      fit: "contain",
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    })
    .png()
    .toFile("public/apple-touch-icon.png");
  console.log("✓ public/apple-touch-icon.png");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
