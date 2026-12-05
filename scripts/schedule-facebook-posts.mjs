#!/usr/bin/env node
/*
 * Schedules approved PawVago Facebook posts on the Facebook Page.
 *
 * Every Markdown file in social/posts/ is one post:
 *
 *   ---
 *   publish_at: 2026-12-07T12:30:00+01:00
 *   link: https://pawvago.com
 *   image: social/images/2026-12-07-1230.png   (optional: makes it a photo post)
 *   video: social/videos/reel.mp4              (optional: makes it a video post)
 *   ---
 *   Post text…
 *
 * A post counts as approved once it is on the main branch (the weekly pull
 * request was merged). This script sends each approved post that is not yet
 * in social/scheduled.json to the Graph API as a scheduled (unpublished)
 * Page post, so it appears in Meta Business Suite under "Scheduled" and goes
 * live at publish_at. Results are written to social/scheduled.json.
 *
 * Env: FB_PAGE_ID, FB_PAGE_TOKEN (GitHub secrets), optional FB_GRAPH_VERSION.
 * Without a token it runs as a dry run and only prints what it would do.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const POSTS_DIR = 'social/posts';
const STATE_FILE = 'social/scheduled.json';
const MIN_LEAD_MS = 15 * 60 * 1000;          // Facebook needs >= 10 min lead time
const MAX_LEAD_MS = 75 * 24 * 60 * 60 * 1000; // and <= 75 days

const pageId = process.env.FB_PAGE_ID;
const token = process.env.FB_PAGE_TOKEN;
const version = process.env.FB_GRAPH_VERSION || 'v23.0';
const dryRun = !pageId || !token;

export function parsePost(raw) {
  const match = raw.replace(/^﻿/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) throw new Error('missing front matter (--- ... ---)');
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const m = line.match(/^([a-z_]+):\s*(.*)$/);
    if (m) meta[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  const message = match[2].trim();
  if (!meta.publish_at) throw new Error('publish_at is missing');
  const time = Date.parse(meta.publish_at);
  if (Number.isNaN(time)) throw new Error(`publish_at is not a valid date: ${meta.publish_at}`);
  if (!message) throw new Error('post text is empty');
  return { ...meta, time, message };
}

async function readState() {
  try { return JSON.parse(await fs.readFile(STATE_FILE, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return {}; throw e; }
}

async function schedule(post) {
  if (post.video) {
    // Video post (vertical videos show up as short-form video): text becomes the description.
    const form = new FormData();
    form.set('description', post.message);
    form.set('published', 'false');
    form.set('scheduled_publish_time', String(Math.floor(post.time / 1000)));
    form.set('access_token', token);
    const bytes = await fs.readFile(post.video);
    form.set('source', new Blob([bytes], { type: 'video/mp4' }), path.basename(post.video));
    const res = await fetch(`https://graph-video.facebook.com/${version}/${pageId}/videos`, { method: 'POST', body: form });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.id) throw new Error(json.error?.message || `HTTP ${res.status}`);
    return json.id;
  }
  if (post.image) {
    // Photo post: upload the image with the text as its caption.
    const form = new FormData();
    form.set('caption', post.message);
    form.set('published', 'false');
    form.set('scheduled_publish_time', String(Math.floor(post.time / 1000)));
    form.set('access_token', token);
    const bytes = await fs.readFile(post.image);
    form.set('source', new Blob([bytes], { type: 'image/png' }), path.basename(post.image));
    const res = await fetch(`https://graph.facebook.com/${version}/${pageId}/photos`, { method: 'POST', body: form });
    const json = await res.json().catch(() => ({}));
    const id = json.post_id || json.id;
    if (!res.ok || !id) throw new Error(json.error?.message || `HTTP ${res.status}`);
    return id;
  }
  const body = new URLSearchParams({
    message: post.message,
    published: 'false',
    scheduled_publish_time: String(Math.floor(post.time / 1000)),
    access_token: token,
  });
  if (post.link) body.set('link', post.link);
  const res = await fetch(`https://graph.facebook.com/${version}/${pageId}/feed`, { method: 'POST', body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.id) throw new Error(json.error?.message || `HTTP ${res.status}`);
  return json.id;
}

async function main() {
  const state = await readState();
  let files = [];
  try { files = (await fs.readdir(POSTS_DIR)).filter(f => f.endsWith('.md')).sort(); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }

  const now = Date.now();
  let failures = 0, scheduled = 0;
  if (dryRun) console.log('FB_PAGE_ID / FB_PAGE_TOKEN not set: dry run, nothing is sent to Facebook.');

  for (const file of files) {
    if (state[file]?.facebook_id) continue;
    let post;
    try {
      post = parsePost(await fs.readFile(path.join(POSTS_DIR, file), 'utf8'));
      for (const f of [post.image, post.video]) if (f) await fs.access(f);
    }
    catch (e) { console.error(`✗ ${file}: ${e.code === 'ENOENT' ? `file not found: ${e.path}` : e.message}`); failures++; continue; }

    if (post.time - now < MIN_LEAD_MS) { console.warn(`⚠ ${file}: publish_at is in the past or under 15 min away, skipped (change the date to schedule it).`); continue; }
    if (post.time - now > MAX_LEAD_MS) { console.log(`… ${file}: more than 75 days ahead, will be scheduled by a later run.`); continue; }

    if (dryRun) { console.log(`• would schedule ${file} for ${post.publish_at}${post.video ? ' with video' : post.image ? ' with image' : ''}`); continue; }
    try {
      const id = await schedule(post);
      state[file] = { facebook_id: id, publish_at: post.publish_at, scheduled_on: new Date().toISOString() };
      scheduled++;
      console.log(`✓ ${file} scheduled for ${post.publish_at} (${id})`);
    } catch (e) {
      console.error(`✗ ${file}: Facebook refused the post: ${e.message}`);
      failures++;
    }
  }

  if (!dryRun) await fs.writeFile(STATE_FILE, JSON.stringify(state, null, 2) + '\n');
  console.log(`Done: ${scheduled} scheduled, ${failures} failed.`);
  if (failures) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main();
