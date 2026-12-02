import DiscoveryWorker from './discovery-worker.js?worker';
import { fetchJSON, shardURL } from './shards.js';

const base = `${import.meta.env.BASE_URL}ranking-data/`;
const cache = new Map();

export function loadManifest(signal) {
  return fetchJSON(`${base}manifest.json`, signal, 'no-cache');
}

async function getShard(url, signal) {
  if (cache.has(url)) {
    const rows = cache.get(url);
    cache.delete(url);
    cache.set(url, rows);
    return rows;
  }
  const rows = await fetchJSON(url, signal);
  if (signal.aborted) throw signal.reason;
  cache.set(url, rows);
  if (cache.size > 12) cache.delete(cache.keys().next().value);
  return rows;
}

export async function loadRanking(manifest, options, signal) {
  const { days, channel, channelNames, query, limit, after } = options;
  const cutoff = days ? Date.now() - days * 86_400_000 : -Infinity;
  const keyword = query.trim().toLocaleLowerCase('zh-Hant');
  const shards = manifest.bands.flat()
    .filter((shard) => shard.maxTime >= cutoff && shard.lastRank > after)
    .sort((a, b) => Math.max(a.firstRank, after + 1) - Math.max(b.firstRank, after + 1));
  let rows = [];
  for (const shard of shards) {
    if (signal.aborted) throw signal.reason;
    if (rows.length > limit && shard.firstRank > rows[limit].rank) break;
    for (const video of await getShard(shardURL(base, manifest, shard.file), signal)) {
      if (video.rank <= after || video.publishedTime < cutoff || (channel !== 'all' && video.channelHandle !== channel)) continue;
      if (keyword && !video.title.toLocaleLowerCase('zh-Hant').includes(keyword) &&
        !`${channelNames.get(video.channelHandle) ?? ''} ${video.channelHandle}`.toLocaleLowerCase('zh-Hant').includes(keyword)) continue;
      rows.push(video);
    }
    rows.sort((a, b) => a.rank - b.rank);
    rows = rows.slice(0, limit + 1);
  }
  const more = rows.length > limit;
  const total = !days && !keyword && channel === 'all' ? manifest.total : !more && after < 0 ? rows.length : null;
  return { rows: rows.slice(0, limit), more, total };
}

export function startDiscovery(manifest, video, callback) {
  let worker;
  try {
    worker = new DiscoveryWorker();
    worker.onmessage = ({ data }) => { worker.terminate(); callback(data); };
    worker.onerror = () => { worker.terminate(); callback({ error: true }); };
    worker.postMessage({ base: new URL(base, location.href).href, manifest, video });
  } catch {
    worker?.terminate();
    callback({ error: true });
  }
  return () => worker?.terminate();
}
