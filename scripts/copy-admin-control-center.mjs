import { cp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const source = resolve(root, "admin-control-center");
const destination = resolve(root, "public/control-center");

// Publish only the original NOVA Control Center files. No third-party admin
// template, iframe, remote archive download, or demo bundle is included.
await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
for (const file of ["index.html", "app.js", "styles.css"]) {
  await cp(resolve(source, file), resolve(destination, file));
}
console.log("Copied the original NOVA Control Center into the Vercel public output.");
