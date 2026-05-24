/**
 * Applies firebase/storage.cors.json to the Firebase Storage bucket.
 * Requires: gcloud CLI authenticated, or set GOOGLE_APPLICATION_CREDENTIALS.
 *
 * Bucket name defaults to NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET from .env.local
 * or pass as first argument: node scripts/apply-storage-cors.mjs my-bucket.appspot.com
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const corsPath = resolve(root, "firebase", "storage.cors.json");

function readEnvLocal() {
  const envPath = resolve(root, ".env.local");
  if (!existsSync(envPath)) return {};
  const out = {};
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = readEnvLocal();
const bucket =
  process.argv[2] ||
  process.env.FIREBASE_STORAGE_BUCKET ||
  env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

if (!bucket) {
  console.error(
    "Usage: npm run deploy:storage-cors -- <bucket-name>\n" +
      "Or set NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET in .env.local",
  );
  process.exit(1);
}

if (!existsSync(corsPath)) {
  console.error("Missing", corsPath);
  process.exit(1);
}

console.log(`Applying CORS to gs://${bucket} from ${corsPath}`);
execSync(`gcloud storage buckets update gs://${bucket} --cors-file="${corsPath}"`, {
  stdio: "inherit",
});
console.log("Done. Add your production origin to firebase/storage.cors.json if needed.");
