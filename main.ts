// Boost X entry program (Node 22, standard library only, no network).
//
// It checks POSTS.json first, then copies it to the output directory.
// The entry itself is the posts on X: up to 4 of your own posts, all from
// one public account, each quoting or replying to a different make.fun post.
// The house reads POSTS.json from the repository and counts each post's
// reposts, quotes and likes on X; nothing this program writes is scored.
//
// Usage outside the grader's container:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function fail(message: string): never {
  console.error(`Invalid POSTS.json: ${message}`);
  process.exit(1);
}

// Before copying, check the list the house will grade: 1 to 4 posts,
// each a status address on x.com or twitter.com, all from the same
// X account. A bad list stops the run here instead of reaching output.
function checkPosts(): void {
  let raw: string;
  try {
    raw = readFileSync(join(BOT_DIR, 'POSTS.json'), 'utf8');
  } catch (err) {
    fail(`could not be read from ${BOT_DIR}: ${(err as Error).message}`);
  }

  let data: unknown;
  try {
    data = JSON.parse(raw!);
  } catch (err) {
    fail(`is not valid JSON: ${(err as Error).message}`);
  }

  if (typeof data !== 'object' || data === null || !('posts' in data)) {
    fail('must be an object with a "posts" list.');
  }

  const posts = (data as { posts: unknown }).posts;
  if (!Array.isArray(posts)) {
    fail('"posts" must be a list of post addresses.');
  }
  if (posts.length < 1 || posts.length > 4) {
    fail(`must hold 1 to 4 posts, but holds ${posts.length}.`);
  }

  let handle: string | null = null;
  for (const item of posts) {
    if (typeof item !== 'string' || item.length === 0) {
      fail('every post must be a text address, not an empty value.');
    }

    let url: URL;
    try {
      url = new URL(item);
    } catch {
      fail(`"${item}" is not a valid address.`);
    }

    const host = url!.hostname.toLowerCase();
    const isX = host === 'x.com' || host === 'www.x.com';
    const isTwitter =
      host === 'twitter.com' ||
      host === 'www.twitter.com' ||
      host === 'mobile.twitter.com';
    if (!isX && !isTwitter) {
      fail(`"${item}" is not an x.com or twitter.com address.`);
    }

    const parts = url!.pathname.split('/').filter((part) => part.length > 0);
    if (parts.length !== 3 || parts[1] !== 'status' || !/^\d+$/.test(parts[2])) {
      fail(`"${item}" is not a status address like x.com/<handle>/status/<id>.`);
    }

    const thisHandle = parts[0].toLowerCase();
    if (handle === null) {
      handle = thisHandle;
    } else if (thisHandle !== handle) {
      fail(`all posts must come from one X account: "${item}" is by ${parts[0]}, not ${handle}.`);
    }
  }
}

checkPosts();

mkdirSync(OUTPUT_DIR, { recursive: true });
try {
  copyFileSync(join(BOT_DIR, 'POSTS.json'), join(OUTPUT_DIR, 'POSTS.json'));
} catch (err) {
  console.error(`POSTS.json could not be copied from ${BOT_DIR}: ${(err as Error).message}`);
  process.exit(1);
}
