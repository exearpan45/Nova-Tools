import { cp, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const source = resolve(root, "admin-control-center");
const destination = resolve(root, "public/control-center");

await mkdir(destination, { recursive: true });
for (const file of ["index.html", "app.js", "styles.css", "adminator.html", "adminator-adapter.js"]) {
  await cp(resolve(source, file), resolve(destination, file));
}
console.log("Copied NOVA Control Center shell to public/control-center for Preview builds.");
