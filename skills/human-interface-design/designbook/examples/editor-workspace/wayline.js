const workspaceName = 'wayline';
const startingFile = 'src/map/overlay.js';
const sourceFiles = {
  'src/map/overlay.js': `import { readFeed } from '../data/feed.js';
import { labelForStop } from './stops.js';
import { freshnessLabel } from '../ui/status.js';

const FEED_URL = '/feeds/wayline.json';
const REFRESH_MS = 15_000;

export async function refreshOverlay(map, now = Date.now()) {
  const feed = await readFeed(FEED_URL);
  const status = freshnessLabel(feed.updatedAt, now);

  map.setMarkers(feed.stops.map(toMarker));
  map.setStatus(status);
  return feed;
}

function toMarker(stop) {
  return {
    id: stop.id,
    title: labelForStop(stop),
    position: [stop.longitude, stop.latitude],
    services: stop.routes,
  };
}

export function mountOverlay(map) {
  let pending = false;

  async function tick() {
    if (pending) return;
    pending = true;
    try {
      await refreshOverlay(map);
    } catch (error) {
      map.setStatus('Live feed unavailable');
    } finally {
      pending = false;
    }
  }

  tick();
  const timer = setInterval(tick, REFRESH_MS);
  return () => clearInterval(timer);
}`,
  'src/map/stops.js': `export function labelForStop(stop) {
  const name = stop.name.trim();
  return stop.platform ? name + ' · ' + stop.platform : name;
}

export const hubs = [
  { id: 'wk', name: 'West Quay', platform: 'A' },
  { id: 'nf', name: 'North Ferry', platform: 'B' },
  { id: 'iw', name: 'Ironworks', platform: 'C' },
];`,
  'src/data/feed.js': `const FALLBACK_PATH = '/feeds/cached.json';

export async function readFeed(path, get = fetch) {
  const response = await get(path);
  if (response.ok) return decodeFeed(await response.json());

  const cached = await get(FALLBACK_PATH);
  if (!cached.ok) throw new Error('Feed unavailable');
  return decodeFeed(await cached.json());
}

export function decodeFeed(payload) {
  return {
    updatedAt: Date.parse(payload.updatedAt),
    stops: payload.stops.filter(hasPosition),
  };
}

function hasPosition(stop) {
  return Number.isFinite(stop.latitude) &&
    Number.isFinite(stop.longitude);
}`,
  'src/ui/status.js': `const SECOND = 1_000;
const STALE_AFTER = 90 * SECOND;

export function freshnessLabel(updatedAt, now) {
  if (!Number.isFinite(updatedAt)) return 'No update time';
  if (now - updatedAt >= STALE_AFTER) return 'Feed is stale';
  return 'Live feed';
}`,
  'test/status.test.js': `import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshnessLabel } from '../src/ui/status.js';

const updated = 1_000_000;

test('the feed is live before ninety seconds', () => {
  assert.equal(freshnessLabel(updated, updated + 89_999), 'Live feed');
});

test('the feed is stale at ninety seconds', () => {
  assert.equal(freshnessLabel(updated, updated + 90_000), 'Feed is stale');
});

test('a missing timestamp is reported separately', () => {
  assert.equal(freshnessLabel(NaN, updated), 'No update time');
});`,
  'package.json': `{
  "name": "wayline",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test"
  }
}`,
  'README.md': `# Wayline

A station map for the waterfront shuttle.

The overlay polls the feed every 15 seconds. It shows
whether the latest station update is still fresh.

The stale threshold is 90 seconds, independent of the
polling interval. The map falls back to a cached feed
when the live endpoint doesn't respond.

Run the freshness checks with npm test.`
};
const baselines = {
  'src/ui/status.js': sourceFiles['src/ui/status.js'].replace('90 * SECOND', '120 * SECOND').replace('>= STALE_AFTER', '> STALE_AFTER'),
  'test/status.test.js': sourceFiles['test/status.test.js'].replaceAll('ninety seconds', 'two minutes').replace('89_999', '120_000').replace('90_000', '120_001')
};
