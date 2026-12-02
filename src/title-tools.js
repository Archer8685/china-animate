const wordSegmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-Hant', { granularity: 'word' }) : null;
const genericTerms = new Set(['動畫', '動漫', '影片', '完整', '完整版', '官方', '中文', '中字', '高清', '最新', '預告', '精華', '片段']);

export function titleTerms(title) {
  const clean = title.normalize('NFKC').toLocaleLowerCase('zh-Hant')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/第\s*\d+\s*[集話期季部]/g, ' ')
    .replace(/\b(?:ep(?:isode)?|season|part)\.?\s*\d+\b/gi, ' ')
    .replace(/\b\d{1,4}\b/g, ' ');
  const terms = new Set(clean.match(/[a-z][a-z0-9]{1,}/g) ?? []);
  for (const chunk of clean.match(/[一-龥ぁ-んァ-ヶー]{2,}/g) ?? []) {
    if (chunk.length <= 12) terms.add(chunk);
    for (let size = 2; size <= Math.min(3, chunk.length); size += 1) {
      for (let index = 0; index <= chunk.length - size; index += 1) terms.add(chunk.slice(index, index + size));
    }
  }
  genericTerms.forEach((term) => terms.delete(term));
  return terms;
}

export function displayTitle(title) {
  let clean = title.trim();
  const workTitle = clean.match(/《([^》]+)》(.*)/);
  if (workTitle) clean = `${workTitle[1]} ${workTitle[2]}`;
  clean = clean
    .replace(/#[^#\s]+/g, ' ')
    .replace(/^(?:MULTISUB\s*)?[📢🔥\s]*(?:新番上線|完結合集)[🔥📢\s]*/i, '')
    .replace(/\s+/g, ' ')
    .replace(/[丨|]\s*$/, '')
    .trim();
  return clean || title;
}

export function seriesKey(title) {
  const workTitle = title.match(/《([^》]+)》/)?.[1] ?? displayTitle(title).split(/[丨|]/)[0];
  const clean = workTitle
    .replace(/第?\s*(?:\d+|[一二三四五六七八九十百兩]+)(?:\s*[~～—–\-至]\s*(?:\d+|[一二三四五六七八九十百兩]+))?\s*[季部集話期]/g, ' ')
    .replace(/\b(?:season|part)\s*\d+\b/gi, ' ')
    .replace(/全集|合集|完結篇|續集|重製版/g, ' ')
    .replace(/\d+$/, '')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .toLocaleLowerCase('zh-Hant');
  return clean.length >= 2 ? clean : '';
}

export function seriesMarker(title) {
  const markers = title.match(/第?\s*(?:\d+|[一二三四五六七八九十百兩]+)(?:\s*[~～—–\-至]\s*(?:\d+|[一二三四五六七八九十百兩]+))?\s*[季部集話期]/g);
  return markers?.at(-1).replace(/\s+/g, '') ?? '同一作品';
}

export function isSameSeries(leftKey, rightKey) {
  if (!leftKey || !rightKey) return false;
  if (leftKey === rightKey) return true;
  const [shorter, longer] = leftKey.length < rightKey.length ? [leftKey, rightKey] : [rightKey, leftKey];
  if (shorter.length < 6) return false;
  if (longer.includes(shorter)) return true;
  const leftPairs = new Set(Array.from({ length: leftKey.length - 1 }, (_, index) => leftKey.slice(index, index + 2)));
  const rightPairs = new Set(Array.from({ length: rightKey.length - 1 }, (_, index) => rightKey.slice(index, index + 2)));
  const sharedPairs = [...leftPairs].filter((pair) => rightPairs.has(pair)).length;
  const similarity = (sharedPairs * 2) / (leftPairs.size + rightPairs.size);
  return similarity >= 0.65;
}

export function semanticTags(video, index) {
  const maxFrequency = Math.max(30, index.count * 0.12);
  const blocked = /新番|上線|漫劇|破曉|合集|一口氣|動漫社|multisub|anime/i;
  const candidates = [...(wordSegmenter?.segment(video.displayTitle) ?? [])]
    .filter(({ isWordLike, segment }) => isWordLike && segment.length >= 2 && !blocked.test(segment) && !genericTerms.has(segment))
    .map(({ segment: term }) => {
      const pairs = term.length === 2
        ? [term]
        : Array.from({ length: term.length - 1 }, (_, offset) => term.slice(offset, offset + 2));
      const frequency = Math.min(...pairs.map((pair) => index.frequency.get(pair) ?? 0));
      const weight = Math.log((index.count + 1) / (frequency + 1)) + 1;
      return { term, frequency, relevance: weight * Math.min(term.length, 8) };
    })
    .filter(({ frequency }) => frequency > 1 && frequency <= maxFrequency)
    .sort((a, b) => b.relevance - a.relevance || b.term.length - a.term.length);
  const selected = [];
  for (const { term } of candidates) {
    if (selected.some((item) => item.includes(term) || term.includes(item))) continue;
    selected.push(term);
    if (selected.length === 3) break;
  }
  return selected;
}
