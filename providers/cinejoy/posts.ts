import type { Post, ProviderContext } from "../types";
import { throwProviderError } from "../providerErrors";

const CINEMETA_CATALOG_BASE = "https://cinemeta-catalogs.strem.io";
const CINEMETA_BASE = "https://v3-cinemeta.strem.io";

function mapMetas(metas: any[] | undefined): Post[] {
  const posts: Post[] = [];
  if (!Array.isArray(metas)) return posts;
  for (const item of metas) {
    const id = item?.imdb_id || item?.id;
    const type = item?.type;
    const title = item?.name || "";
    const image = item?.poster || "";
    if (!id || !title || !image) continue;
    posts.push({
      title,
      link: `${CINEMETA_BASE}/meta/${type}/${id}.json`,
      image,
    });
  }
  return posts;
}

export const getPosts = async function ({
  filter,
  page = 1,
  signal,
  providerContext,
}: {
  filter: string;
  page: number;
  providerValue: string;
  signal: AbortSignal;
  providerContext: ProviderContext;
}): Promise<Post[]> {
  try {
    if (page > 1) return [];
    const url = `${CINEMETA_CATALOG_BASE}${filter}`;
    const res = await providerContext.axios.get(url, {
      headers: providerContext.commonHeaders,
      signal,
    });
    return mapMetas(res.data?.metas);
  } catch (err) {
    throwProviderError("Cinejoy", "posts", err);
  }
};

export const getSearchPosts = async function ({
  searchQuery,
  page = 1,
  signal,
  providerContext,
}: {
  searchQuery: string;
  page: number;
  providerValue: string;
  signal: AbortSignal;
  providerContext: ProviderContext;
}): Promise<Post[]> {
  try {
    if (page > 1) return [];
    const q = (searchQuery || "").trim();
    if (!q) return [];
    const encoded = encodeURIComponent(q);
    const [seriesRes, movieRes] = await Promise.all([
      providerContext.axios.get(`${CINEMETA_BASE}/catalog/series/top/search=${encoded}.json`, {
        headers: providerContext.commonHeaders,
        signal,
      }),
      providerContext.axios.get(`${CINEMETA_BASE}/catalog/movie/top/search=${encoded}.json`, {
        headers: providerContext.commonHeaders,
        signal,
      }),
    ]);
    return [...mapMetas(seriesRes.data?.metas), ...mapMetas(movieRes.data?.metas)];
  } catch (err) {
    throwProviderError("Cinejoy", "search posts", err);
  }
};
