export async function fetchJSON(url, signal, cache = 'default') {
  const response = await fetch(url, { signal, cache });
  if (!response.ok) throw Error(`Ranking data HTTP ${response.status}: ${url}`);
  return response.json();
}

export function shardURL(base, manifest, file) {
  return `${base}${manifest.revision}/${file}`;
}
