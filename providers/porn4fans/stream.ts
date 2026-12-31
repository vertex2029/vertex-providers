import type { ProviderContext, Stream } from "../types";
import { throwProviderError } from "../providerErrors";
import { BASE_URL, REQUEST_HEADERS } from "./posts";

type Candidate = {
  url: string;
  quality: string;
};

function extractCandidates(html: string): Candidate[] {
  const keys = ["video_url", "video_alt_url", "video_alt_url2", "video_alt_url3"];
  const results: Candidate[] = [];
  const seen = new Set<string>();

  for (const key of keys) {
    const urlMatch = html.match(new RegExp(`${key}:\\s*'([^']+)'`));
    const url = urlMatch?.[1]?.trim() || "";
    if (!url || !url.startsWith("http") || url.includes("login-required")) {
      continue;
    }
    if (!url.includes("get_file") && !url.includes(".mp4") && !url.includes(".m3u8")) {
      continue;
    }
    if (seen.has(url)) continue;
    seen.add(url);

    const textMatch = html.match(new RegExp(`${key}_text:\\s*'([^']+)'`));
    const quality = textMatch?.[1]?.trim() || "auto";
    results.push({ url, quality });
  }

  results.sort(
    (a, b) => (parseInt(b.quality, 10) || 0) - (parseInt(a.quality, 10) || 0),
  );
  return results;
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
    const { axios } = providerContext;
    const { data } = await axios.get<string>(link, {
      headers: REQUEST_HEADERS,
      signal,
    });
    const candidates = extractCandidates(data || "");
    const headers = {
      "User-Agent": REQUEST_HEADERS["User-Agent"],
      Referer: link,
      Origin: BASE_URL,
    };

    return candidates.map(({ url, quality }) => ({
      server: `Porn4Fans MP4 (${quality})`,
      link: url,
      type: url.includes(".m3u8") ? "m3u8" : "mp4",
      quality,
      headers,
    }));
  } catch (err) {
    throwProviderError("Porn4Fans", "stream", err);
  }
}
