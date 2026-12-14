// Validate POSTS.json for this entry, then copy it byte for byte to the
// output directory. Node 22 standard library only; no network.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const source = join(botDir, "POSTS.json");

function fail(message: string): never {
  console.error(`POSTS.json: ${message}`);
  process.exit(1);
}

let raw: string;
try {
  raw = readFileSync(source, "utf8");
} catch {
  fail(`cannot read ${source}`);
}

let data: unknown;
try {
  data = JSON.parse(raw);
} catch {
  fail("not valid JSON");
}

if (data === null || typeof data !== "object" || Array.isArray(data)) {
  fail("top level must be an object");
}
const keys = Object.keys(data as Record<string, unknown>);
if (keys.length !== 1 || keys[0] !== "posts") {
  fail('only key allowed is "posts"');
}
const posts = (data as { posts: unknown }).posts;
if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
  fail("posts must be a list of 1 to 4 addresses");
}

const pattern =
  /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/(?:i\/web\/status\/(\d+)|([A-Za-z0-9_]{1,15})\/status\/(\d+))(?:[?#].*)?$/;
const ids = new Set<string>();
let handle: string | null = null;

for (const [index, entry] of posts.entries()) {
  const label = `post ${index + 1}`;
  if (typeof entry !== "string") fail(`${label} is not a string`);
  if (entry !== entry.trim()) fail(`${label} has surrounding whitespace`);
  const match = pattern.exec(entry);
  if (!match) fail(`${label} is not an X status address: ${entry}`);
  const id = match[1] ?? match[3];
  if (id.startsWith("0")) fail(`${label} has a leading-zero status id`);
  if (ids.has(id)) fail(`${label} repeats status id ${id}`);
  ids.add(id);
  const who = match[2]?.toLowerCase();
  if (who !== undefined) {
    if (who === "makefunai") fail(`${label} is by @makefunai`);
    if (handle === null) handle = who;
    else if (handle !== who) fail(`${label} is by a different account`);
  }
}

mkdirSync(outputDir, { recursive: true });
copyFileSync(source, join(outputDir, "POSTS.json"));
console.log(`ok: ${posts.length} post(s) validated and copied`);
