const normalize = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const similarity = (query, candidate) => {
  const left = normalize(query);
  const right = normalize(candidate);
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (` ${right} `.includes(` ${left} `) || ` ${left} `.includes(` ${right} `)) return 0.9;

  const leftTokens = new Set(left.split(" "));
  const rightTokens = new Set(right.split(" "));
  const overlap = [...leftTokens].filter((token) => rightTokens.has(token)).length;
  return overlap / Math.max(leftTokens.size, rightTokens.size);
};

const getHighQualityArtworkUrl = (url) => {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return null;
  return url.replace(/\b\d+x\d+(?=bb)/i, "1000x1000");
};

const findBestMatch = (results, title, artist) => {
  let best = null;
  let bestScore = -1;

  for (const result of results) {
    if (!result.trackName || !result.artistName) continue;

    const titleScore = similarity(title, result.trackName);
    const artistScore = similarity(artist, result.artistName);
    if (titleScore < 0.8 || artistScore < 0.8) continue;

    const score = titleScore * 0.6 + artistScore * 0.4;
    if (score > bestScore) {
      best = result;
      bestScore = score;
    }
  }

  return best;
};

const lookupArtwork = async (title, artist) => {
  if (!String(title ?? "").trim() || !String(artist ?? "").trim()) return null;

  const params = new URLSearchParams({
    term: `${title} ${artist}`,
    entity: "song",
    media: "music",
    limit: "25",
  });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(`https://itunes.apple.com/search?${params}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`iTunes Search API returned ${response.status}`);

    const data = await response.json();
    const match = findBestMatch(data.results ?? [], title, artist);
    return getHighQualityArtworkUrl(match?.artworkUrl600 ?? match?.artworkUrl100);
  } finally {
    clearTimeout(timeout);
  }
};

module.exports = { findBestMatch, getHighQualityArtworkUrl, lookupArtwork };
