import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { displayTitle, semanticTags, titleTerms } from '../src/title-tools.js';

const source = new URL('../public/data/videos.json', import.meta.url);
const DAY = 86_400_000;
const boundaries = [1, 7, 30, 90, 365].map((days) => days * DAY);

export function buildRankings(outDir) {
  const bytes = readFileSync(source);
  const { updatedAt, videos } = JSON.parse(bytes);
  const snapshot = Date.parse(updatedAt);
  if (!Number.isFinite(snapshot) || !Array.isArray(videos) || !videos.length) throw Error('Invalid ranking snapshot');
  const bins = Array.from({ length: boundaries.length + 1 }, () => []);
  const frequency = new Map();
  // Preserve source rows, including repeated YouTube IDs. Rank is the unique row key.
  const ranked = videos.slice().sort((a, b) => b.viewCount - a.viewCount);
  ranked.forEach((video, rank) => {
    const { id, channelHandle, title, publishedAt, viewCount, thumbnail, url, durationSeconds } = video;
    const time = Date.parse(publishedAt);
    if (!id || !Number.isFinite(time) || !Number.isFinite(viewCount) || typeof title !== 'string') {
      throw Error(`Invalid video: ${id}`);
    }
    const band = boundaries.findIndex((age) => snapshot - time <= age);
    const formatted = displayTitle(title);
    bins[band < 0 ? boundaries.length : band].push({ id, channelHandle, title, displayTitle: formatted, publishedTime: time, viewCount, thumbnail, url, durationSeconds, rank });
    for (const term of titleTerms(title)) frequency.set(term, (frequency.get(term) ?? 0) + 1);
  });

  // Hash the source and the generation logic so updated files never mix with cached shards.
  const revision = createHash('sha256').update(bytes).update(readFileSync(new URL('./build-rankings.mjs', import.meta.url)))
    .update(readFileSync(new URL('../src/title-tools.js', import.meta.url))).digest('hex').slice(0, 20);
  const data = join(outDir, 'ranking-data');
  const versionDir = join(data, revision);
  mkdirSync(versionDir, { recursive: true });
  const write = (name, value) => writeFileSync(join(versionDir, name), JSON.stringify(value));
  const bands = bins.map((bin, band) => {
    const shards = [];
    for (let start = 0; start < bin.length;) {
      const rows = bin.slice(start, start + (start === 0 ? 128 : 1024));
      const file = `${band}-${shards.length}.json`;
      for (const video of rows) video.tags = semanticTags(video, { count: videos.length, frequency });
      write(file, rows);
      shards.push({ file, firstRank: rows[0].rank, lastRank: rows.at(-1).rank, maxTime: Math.max(...rows.map((r) => r.publishedTime)), count: rows.length });
      start += rows.length;
    }
    return shards;
  });
  const maxFrequency = Math.max(30, videos.length * 0.12);
  write('terms.json', Object.fromEntries([...frequency].filter(([, count]) => count > 1 && count <= maxFrequency)));
  writeFileSync(join(data, 'manifest.json'), JSON.stringify({ revision, updatedAt, total: videos.length, bands }));
  console.log(`Rankings: ${videos.length} videos in ${bands.flat().length} shards (${revision})`);
}
