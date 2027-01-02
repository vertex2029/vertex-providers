import {
  applyCinemetaMeta,
  CinemetaMeta,
  CinemetaVideo,
  enrichCinemetaEpisodes,
  formatEpisodeTitle,
  getCinemetaMeta,
} from "../getCinemetaMeta";
import { throwProviderError } from "../providerErrors";
import { EpisodeLink, Info, Link, ProviderContext } from "../types";

function parseRequest(link: string): { imdbId: string; type: string } {
  const imdbId = link.match(/tt\d+/)?.[0] || "";
  const type = /\bseries\b/i.test(link) ? "series" : "movie";
  if (!imdbId) throw new Error(`Missing IMDb ID in metadata link: ${link}`);
  return { imdbId, type };
}

function createPayload(
  imdbId: string,
  type: string,
  meta: CinemetaMeta,
  video?: CinemetaVideo,
): string {
  const parts = video?.id?.split(":") || [];
  return JSON.stringify({
    title: meta.name || "",
    imdbId,
    season: video?.season?.toString() || parts[1] || "",
    episode: (video?.episode ?? video?.number)?.toString() || parts[2] || "",
    type,
    tmdbId: meta.moviedb_id?.toString() || "",
    year: meta.year,
  });
}

export const getMeta = async function ({
  link,
  providerContext,
}: {
  link: string;
  providerContext: ProviderContext;
}): Promise<Info> {
  try {
    const { imdbId, type } = parseRequest(link);
    const meta = await getCinemetaMeta(imdbId, type, providerContext);
    if (!meta) {
      return {
        title: imdbId,
        synopsis: "",
        image: "",
        imdbId,
        type,
        linkList: [],
      };
    }

    const linkList: Link[] = [];
    if (type === "series") {
      const seasons = new Map<number, EpisodeLink[]>();
      const now = Date.now();
      for (const video of meta.videos || []) {
        const episode = video.episode ?? video.number;
        if (!video.season || video.season <= 0 || !episode) continue;
        const releaseStr = video.released || video.firstAired;
        if (releaseStr) {
          const ts = new Date(releaseStr).getTime();
          if (!isNaN(ts) && ts > now) continue;
        }
        const episodes = seasons.get(video.season) || [];
        episodes.push({
          title: formatEpisodeTitle(episode, video.name),
          link: createPayload(imdbId, "series", meta, video),
        });
        seasons.set(video.season, episodes);
      }

      for (const season of [...seasons.keys()].sort((a, b) => a - b)) {
        const rawEpisodes = seasons.get(season) || [];
        if (!rawEpisodes.length) continue;
        linkList.push({
          title: `Season ${season}`,
          directLinks: enrichCinemetaEpisodes(rawEpisodes, meta.videos || [], season),
        });
      }
    } else {
      linkList.push({
        title: meta.name || "Movie",
        directLinks: [
          {
            title: "Movie",
            type: "movie",
            link: createPayload(imdbId, "movie", meta),
          },
        ],
      });
    }

    return applyCinemetaMeta(
      {
        title: meta.name || "",
        synopsis: meta.description || "",
        image: meta.background || meta.poster || "",
        poster: meta.poster || "",
        imdbId: imdbId || meta.imdb_id || "",
        type,
        linkList,
      },
      meta,
    );
  } catch (err) {
    throwProviderError("Cinejoy", "metadata", err);
  }
};
