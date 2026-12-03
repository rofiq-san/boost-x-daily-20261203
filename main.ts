// Boost X Daily entry — checks the post list, then hands it to the grader.
//
// The four X posts are the entry. Each one quotes a different make.fun
// post, all from the same public account, and this program only makes
// sure the list in POSTS.json is well formed before copying it to the
// output folder. The house reads the posts themselves from X and adds
// up their reposts, quotes and likes; nothing written here is scored.
//
// Run it the way the grader does:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SOURCE_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const DEST_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function die(reason: string): never {
  console.error(`POSTS.json is not usable: ${reason}`);
  process.exit(1);
}

// A status link looks like x.com/<handle>/status/<digits> (or the same
// on twitter.com). Returns the handle in lower case, or nothing when the
// address is not a status link at all.
function handleOf(address: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(address);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  const onX = host === 'x.com' || host === 'www.x.com';
  const onTwitter =
    host === 'twitter.com' ||
    host === 'www.twitter.com' ||
    host === 'mobile.twitter.com';
  if (!onX && !onTwitter) return null;

  const segments = parsed.pathname.split('/').filter((s) => s !== '');
  if (segments.length !== 3) return null;
  if (segments[1] !== 'status') return null;
  if (!/^[0-9]+$/.test(segments[2])) return null;
  if (segments[0].length === 0) return null;
  return segments[0].toLowerCase();
}

function loadPostList(): string[] {
  let text: string;
  try {
    text = readFileSync(join(SOURCE_DIR, 'POSTS.json'), 'utf8');
  } catch (err) {
    die(`could not read it from ${SOURCE_DIR}: ${(err as Error).message}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text!);
  } catch (err) {
    die(`is not valid JSON: ${(err as Error).message}`);
  }

  if (typeof parsed !== 'object' || parsed === null || !('posts' in parsed)) {
    die('must be an object holding a "posts" list.');
  }
  const posts = (parsed as { posts: unknown }).posts;
  if (!Array.isArray(posts)) {
    die('"posts" must be a list.');
  }
  if (posts.length < 1 || posts.length > 4) {
    die(`must name 1 to 4 posts, but names ${posts.length}.`);
  }

  let firstHandle: string | null = null;
  const seenIds = new Set<string>();
  for (const entry of posts) {
    if (typeof entry !== 'string' || entry.trim() === '') {
      die('every entry must be a non-empty address.');
    }
    const handle = handleOf(entry);
    if (handle === null) {
      die(`"${entry}" is not an x.com or twitter.com status address.`);
    }
    // The house reads a post named twice only once, so catch it here.
    const postId = new URL(entry).pathname.split('/').filter((s) => s !== '')[2];
    if (seenIds.has(postId)) {
      die(`"${entry}" names a post already in the list — name each post once.`);
    }
    seenIds.add(postId);
    if (firstHandle === null) {
      firstHandle = handle;
    } else if (handle !== firstHandle) {
      die(`every post must be from one account — "${entry}" is from @${handle}, the rest from @${firstHandle}.`);
    }
  }
  return posts as string[];
}

const posts = loadPostList();
console.log(`POSTS.json OK: ${posts.length} post(s) from one account.`);

mkdirSync(DEST_DIR, { recursive: true });
try {
  copyFileSync(join(SOURCE_DIR, 'POSTS.json'), join(DEST_DIR, 'POSTS.json'));
} catch (err) {
  console.error(`POSTS.json could not be copied: ${(err as Error).message}`);
  process.exit(1);
}
