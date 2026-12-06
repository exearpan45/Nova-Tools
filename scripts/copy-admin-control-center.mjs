import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, resolve, relative, sep } from "node:path";
import { gunzipSync } from "node:zlib";

const root = process.cwd();
const source = resolve(root, "admin-control-center");
const destination = resolve(root, "public/control-center");
await mkdir(destination, { recursive: true });

for (const file of ["index.html", "app.js", "styles.css", "adminator.html", "adminator-adapter.js"]) {
  await cp(resolve(source, file), resolve(destination, file));
}

// Pull the exact, pinned upstream Adminator release archive at build time.
// The original dist files are copied byte-for-byte; NOVA integration stays
// in the separate wrapper/adapter files above.
const version = "4.4.1";
const tarballUrl = "https://registry.npmjs.org/adminator-admin-dashboard/-/adminator-admin-dashboard-" + version + ".tgz";
const expectedIntegrity = "XpyVmsXdzQhPH9mGLHdceeqfFYNA/MQ79UP6KupaV9T5jKYqQJTVmynJ7kt6g3hdShKc6tlevoOzA1/3unAk2Q==";
const response = await fetch(tarballUrl);
if (!response.ok) throw new Error("Could not download the pinned Adminator release: HTTP " + response.status);
const archive = Buffer.from(await response.arrayBuffer());
const actualIntegrity = createHash("sha512").update(archive).digest("base64");
if (actualIntegrity !== expectedIntegrity) throw new Error("Adminator archive integrity verification failed.");

const tar = gunzipSync(archive);
const adminatorDir = resolve(destination, "adminator");
await rm(adminatorDir, { recursive: true, force: true });
await mkdir(adminatorDir, { recursive: true });

let offset = 0;
let extracted = 0;
while (offset + 512 <= tar.length) {
  const header = tar.subarray(offset, offset + 512);
  if (header.every(byte => byte === 0)) break;
  const readField = (start, end) => header.toString("utf8", start, end).replace(/\0.*$/, "");
  const name = readField(0, 100);
  const prefix = readField(345, 500);
  const fullName = (prefix ? prefix + "/" : "") + name;
  const size = Number.parseInt(readField(124, 136).trim() || "0", 8) || 0;
  const type = readField(156, 157);
  const dataStart = offset + 512;
  const dataEnd = dataStart + size;

  if (fullName.startsWith("package/dist/")) {
    const relativeName = fullName.slice("package/dist/".length);
    const target = resolve(adminatorDir, relativeName);
    const safeRelative = relative(adminatorDir, target);
    if (safeRelative.startsWith(".." + sep) || safeRelative === "..") throw new Error("Unsafe path in Adminator archive.");
    if (type === "5") {
      await mkdir(target, { recursive: true });
    } else if (type === "" || type === "0" || type === "\0") {
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, tar.subarray(dataStart, dataEnd));
      extracted += 1;
    }
  }
  offset = dataStart + Math.ceil(size / 512) * 512;
}
if (!extracted) throw new Error("The Adminator release archive did not contain its dist files.");
// Fail the build if the dashboard entry point is missing; a partial static copy
// would otherwise deploy successfully but leave the owner iframe on a blank page.
const entryHtml = await readFile(resolve(adminatorDir, "index.html"), "utf8");
// Give the upstream entry document a unique URL so Vercel cleanUrls and SPA fallbacks
// cannot confuse /adminator/index.html with the NOVA owner shell route.
await writeFile(resolve(adminatorDir, "dashboard.html"), entryHtml, "utf8");
if (!entryHtml.includes("<main") || !entryHtml.includes("class=\"content\"")) {
  throw new Error("The pinned Adminator release is missing its expected main.content dashboard shell.");
}
console.log("Copied NOVA owner shell and " + extracted + " verified original Adminator release files (v" + version + ") into Preview output; index.html shell verified.");
