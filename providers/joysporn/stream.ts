import type { ProviderContext, Stream } from "../types";
import { throwProviderError } from "../providerErrors";
import { BASE_URL, REQUEST_HEADERS } from "./posts";

const STREAM_HEADERS = {
  "User-Agent": REQUEST_HEADERS["User-Agent"],
  Referer: `${BASE_URL}/`,
  Origin: BASE_URL,
};

function buildMp4Url(raw: string): { url: string; quality: string } | null {
  // Format: hash;quality;bitrate;s;id;expires;sig;node
  const parts = raw.split(";");
  if (parts.length < 8) return null;

  const quality = parts[1].trim();
  const id = Number(parts[4]);
  const expires = parts[5].trim();
  const sig = parts[6].trim();
  const node = parts[7].trim();
  if (!quality || !Number.isFinite(id) || !expires || !sig || !node) {
    return null;
  }

  const bucket = Math.floor(id / 1000) * 1000;
  const suffix =
    quality === "720p" ? "" : `_${quality === "2160p" ? "4k" : quality}`;
  const file = `${id}${suffix}.mp4`;
  // whlvid serves real seekable video/mp4; whpvid 302-redirects non-mobile requests.
  return {
    quality,
    url: `https://${node}.vstor.top/whlvid/${expires}/${sig}/${bucket}/${id}/${file}/${file}`,
  };
}

export async function getStream({
  link,
  signal,
  providerContext,
}: {
  link: string;
  type?: string;
  signal?: AbortSignal;
  providerContext: ProviderContext;
}): Promise<Stream[]> {
  try {
    const { axios, cheerio } = providerContext;
    const { data } = await axios.get<string>(link, {
      headers: REQUEST_HEADERS,
      signal,
    });
    const $ = cheerio.load(data || "");

    const parsed: { url: string; quality: string }[] = [];
    const seen = new Set<string>();

    $("#loadlinks div[data-c]").each((_, el) => {
      const raw = $(el).attr("data-c") || "";
      const entry = buildMp4Url(raw);
      if (!entry || seen.has(entry.url)) return;
      seen.add(entry.url);
      parsed.push(entry);
    });

    parsed.sort(
      (a, b) => (parseInt(b.quality, 10) || 0) - (parseInt(a.quality, 10) || 0),
    );

    return parsed.map(({ quality, url }) => ({
      server: `Joysporn MP4 (${quality})`,
      link: url,
      type: "mp4",
      quality,
      headers: STREAM_HEADERS,
    }));
  } catch (err) {
    throwProviderError("Joysporn", "stream", err);
  }
}
