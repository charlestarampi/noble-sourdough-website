import { copyFile, cp, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = process.argv[2] && resolve(process.argv[2]);
const release = process.argv[3] && resolve(process.argv[3]);
if (!source || !release || release === source || release.startsWith(source + "/")) {
  throw new Error("Usage: node build.mjs <existing catalogue export> <new staging directory>");
}

const pages = ["index.html", "catalogues.json", "site.css", "site.js", "packaging.css", "packaging.js"];
for (const page of pages) {
  if (!(await stat(join(source, page))).isFile()) throw new Error(`Missing catalogue file: ${page}`);
}
const photos = await readdir(join(source, "assets"), { withFileTypes: true });
if (!photos.length || photos.some((file) => !file.isFile() || !/^[A-Za-z0-9_.-]+\.(?:webp|otf|ttf)$/.test(file.name))) {
  throw new Error("Unexpected files in the catalogue assets directory");
}
const { clientLogos = {} } = JSON.parse(await readFile(join(source, "catalogues.json"), "utf8"));
const assetNames = new Set(photos.map((file) => file.name));
const here = dirname(fileURLToPath(import.meta.url));
const logoDirectory = join(here, "../client-logos");
const versionedLogos = new Set(await readdir(logoDirectory));
const logoOverrides = [];
for (const slug of new Set(Object.values(clientLogos))) {
  if (typeof slug !== "string" || !/^[a-z0-9-]+$/.test(slug)) {
    throw new Error("The catalogue references an invalid client logo.");
  }
  const filename = `client-logo-${slug}.webp`;
  if (versionedLogos.has(filename)) logoOverrides.push(filename);
  else if (!assetNames.has(filename)) {
    throw new Error("The catalogue references a client logo missing from the export.");
  }
}

await mkdir(release);
const output = join(release, ".vercel", "output");
const handler = join(output, "functions", "profile.func");
const privateFiles = join(handler, "catalogue");
await mkdir(privateFiles, { recursive: true });
for (const page of pages) await copyFile(join(source, page), join(privateFiles, page));
await copyFile(join(here, "../../../public/assets/img/favicon.png"), join(privateFiles, "favicon.png"));
await cp(join(source, "assets"), join(privateFiles, "assets"), { recursive: true });
for (const logo of logoOverrides) await copyFile(join(logoDirectory, logo), join(privateFiles, "assets", logo));
await copyFile(join(here, "../intro/dashboard-intro.js"), join(privateFiles, "dashboard-intro.js"));
for (const file of ["noble-sourdough-logo-animation.mp4", "noble-sourdough-logo-horizontal-cream.webp"]) {
  await copyFile(join(here, "../intro", file), join(privateFiles, "assets", file));
}
await copyFile(join(here, "../../../public/assets/img/brand/noble-icon-cream.webp"), join(privateFiles, "assets", "noble-icon-cream.webp"));
for (const file of ["server.mjs", "pages.mjs", "packaging.mjs"]) await copyFile(join(here, file), join(handler, file));

await writeFile(join(handler, ".vc-config.json"), JSON.stringify({
  runtime: "nodejs22.x",
  handler: "server.mjs",
  launcherType: "Nodejs",
  supportsResponseStreaming: true
}));
await writeFile(join(output, "config.json"), JSON.stringify({
  version: 3,
  routes: [{ src: "^/.*$", dest: "/profile" }]
}));
console.log(`Packaged ${pages.length + photos.length + 5} catalogue files inside the authenticated function.`);
