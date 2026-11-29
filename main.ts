// Nine seconds before the deadline — entry program (Node 22, standard library only).
//
// The entry is a post on X. This program's only job is to hand the post's address to the grader: it reads POST.json
// from the repository, refuses to pass on anything that is not a real X status address (the starter's placeholder
// included), and copies the file byte for byte to /output/POST.json. No network, no clock, same bytes every run.
//
// Locally:  mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_BYTES = 16384;

// https://x.com/<handle>/status/<id> (or twitter.com, with www. or mobile., or /i/web/status/<id>),
// the id digits only; a query or fragment after it is allowed, as X's Copy link sometimes adds one.
const STATUS_URL =
  /^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:[A-Za-z0-9_]{1,15}|i\/web)\/status\/([0-9]{1,20})\/?(?:[?#].*)?$/;

function fail(why: string): never {
  console.error(`POST.json refused: ${why}`);
  process.exit(1);
}

export function checkPost(raw: Buffer): string {
  if (raw.length > MAX_BYTES) fail(`it is ${raw.length} bytes, over the ${MAX_BYTES}-byte cap`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.toString('utf8'));
  } catch (err) {
    fail(`it is not JSON (${(err as Error).message})`);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) fail('it is not a JSON object');
  const url = (parsed as Record<string, unknown>).url;
  if (typeof url !== 'string') fail('it has no "url" string');
  const m = STATUS_URL.exec(url);
  if (m === null) fail(`"${url}" is not an X status address like https://x.com/<handle>/status/<id>`);
  if (/^0+$/.test(m[1])) fail(`"${url}" has no real status id`);
  return url;
}

let raw: Buffer;
try {
  raw = readFileSync(join(BOT_DIR, 'POST.json'));
} catch (err) {
  fail(`it could not be read from ${BOT_DIR}: ${(err as Error).message}`);
}
checkPost(raw);
mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(join(OUTPUT_DIR, 'POST.json'), raw);
