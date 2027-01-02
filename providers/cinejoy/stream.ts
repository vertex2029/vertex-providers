import { extractCinejoyStreams } from "../extractors/cinejoy";
import { throwProviderError } from "../providerErrors";
import { ProviderContext, Stream } from "../types";

export const getStream = async function ({
  link,
  type,
  signal,
  providerContext,
}: {
  link: string;
  type: string;
  signal: AbortSignal;
  providerContext: ProviderContext;
}): Promise<Stream[]> {
  try {
    const payload = JSON.parse(link);
    const tmdbId = String(payload?.tmdbId || "");
    if (!tmdbId) return [];

    return await extractCinejoyStreams({
      tmdbId,
      imdbId: payload?.imdbId,
      title: payload?.title,
      year: payload?.year ? String(payload.year) : undefined,
      season: payload?.season,
      episode: payload?.episode,
      type: payload?.type || type || "movie",
      providerContext,
      signal,
    });
  } catch (err) {
    throwProviderError("Cinejoy", "stream", err);
  }
};
