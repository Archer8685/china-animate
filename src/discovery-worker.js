import { isSameSeries, seriesKey, seriesMarker, titleTerms } from './title-tools.js';
import { fetchJSON, shardURL } from './shards.js';

self.onmessage = async ({ data: { base, manifest, video: source } }) => {
  try {
    const frequency = await fetchJSON(shardURL(base, manifest, 'terms.json'));
    const weights = new Map([...titleTerms(source.title)]
      .filter((term) => Object.hasOwn(frequency, term))
      .map((term) => [term, Math.log((manifest.total + 1) / (frequency[term] + 1)) + 1]));
    const totalWeight = Math.max(1, [...weights.values()].reduce((sum, weight) => sum + weight, 0));
    const selectedKey = seriesKey(source.title);
    const series = [];
    const related = [];
    let seriesCount = 0;
    const byDate = (a, b) => b.video.publishedTime - a.video.publishedTime || a.video.rank - b.video.rank;
    const byScore = (a, b) => b.score - a.score || a.video.rank - b.video.rank;
    // Keep at most four shards in flight and only retain the best matches.
    const shards = manifest.bands.flat();
    for (let offset = 0; offset < shards.length; offset += 4) {
      const batches = await Promise.all(shards.slice(offset, offset + 4)
        .map(({ file }) => fetchJSON(shardURL(base, manifest, file))));
      const rows = batches.flat();
      for (const video of rows) {
        if (video.id === source.id) continue;
        if (isSameSeries(seriesKey(video.title), selectedKey)) {
          seriesCount += 1;
          series.push({ video, reasons: [seriesMarker(video.title)] });
          series.sort(byDate);
          if (series.length > 60) series.pop();
          continue;
        }
        if (!weights.size) continue;
        const terms = titleTerms(video.title);
        const matches = [...weights].filter(([term]) => terms.has(term));
        const score = matches.reduce((sum, [, weight]) => sum + weight, 0) / totalWeight;
        if (score < 0.08) continue;
        if (related.length === 8 && byScore({ video, score }, related.at(-1)) >= 0) continue;
        matches.sort(([a, aw], [b, bw]) => bw - aw || b.length - a.length);
        const reasons = matches.filter(([term], index) => !matches.slice(0, index).some(([prior]) => prior.includes(term)))
          .slice(0, 3).map(([term]) => term);
        related.push({ video, score, reasons });
        related.sort(byScore);
        if (related.length > 8) related.pop();
      }
    }
    self.postMessage({ series, related, seriesCount });
  } catch {
    self.postMessage({ error: true });
  }
};
