import { cp, mkdir, rm } from "node:fs/promises";

await rm(new URL("./dist", import.meta.url), { recursive: true, force: true });
await mkdir(new URL("./dist", import.meta.url), { recursive: true });
for (const file of ["index.html", "app.js", "styles.css", "_headers", "robots.txt", "_routes.json"]) {
  await cp(new URL("./" + file, import.meta.url), new URL("./dist/" + file, import.meta.url));
}
console.log("Built the standalone NOVA Control Center static shell for Cloudflare Pages.");
