/**
 * Generates SketchRx launcher, splash, and web icon assets from public/SketchRx Icon.png.
 * Run: node scripts/generate-sketchrx-brand-assets.mjs
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const SOURCE = path.join(ROOT, "public", "SketchRx Icon.png");
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

async function iconOnWhite(size) {
  return sharp(SOURCE)
    .resize(size, size, { fit: "contain", background: WHITE })
    .flatten({ background: WHITE })
    .png()
    .toBuffer();
}

async function writeIconOnWhite(filePath, size) {
  await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
  await sharp(await iconOnWhite(size)).png().toFile(filePath);
}

async function main() {
  if (!fs.existsSync(SOURCE)) {
    console.error("Missing source:", SOURCE);
    process.exit(1);
  }

  const outputs = [
    [path.join(ROOT, "public", "sketchrx-app-icon.png"), 512],
    [path.join(ROOT, "src", "app", "icon.png"), 512],
    [path.join(ROOT, "src", "app", "apple-icon.png"), 180],
    [path.join(ROOT, "SketchRx", "app", "src", "main", "res", "drawable-nodpi", "ic_launcher_foreground.png"), 432],
    [path.join(ROOT, "SketchRx", "app", "src", "main", "res", "drawable-nodpi", "splash_logo.png"), 288],
  ];

  const mipmapSizes = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
  };

  for (const [dir, px] of Object.entries(mipmapSizes)) {
    outputs.push([
      path.join(ROOT, "SketchRx", "app", "src", "main", "res", dir, "ic_launcher.png"),
      px,
    ]);
    outputs.push([
      path.join(ROOT, "SketchRx", "app", "src", "main", "res", dir, "ic_launcher_round.png"),
      px,
    ]);
  }

  for (const [filePath, size] of outputs) {
    await writeIconOnWhite(filePath, size);
    console.log("wrote", path.relative(ROOT, filePath), size);
  }

  // Splash branding: SketchRx wordmark, width-constrained
  const brandingOut = path.join(
    ROOT,
    "SketchRx",
    "app",
    "src",
    "main",
    "res",
    "drawable-nodpi",
    "splash_branding.png",
  );
  await sharp(path.join(ROOT, "public", "SketchRx.png"))
    .resize(360, null, { fit: "inside", withoutEnlargement: true })
    .png()
    .toFile(brandingOut);
  console.log("wrote", path.relative(ROOT, brandingOut), "from SketchRx.png");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
