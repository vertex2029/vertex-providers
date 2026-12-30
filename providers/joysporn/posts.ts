import type { Post, ProviderContext } from "../types";
import { throwProviderError } from "../providerErrors";

export const BASE_URL = "https://joysporn.com";

export const REQUEST_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  Referer: `${BASE_URL}/`,
};

type PostRequest = {
  filter?: string;
  page?: number;
  signal?: AbortSignal;
  providerContext: ProviderContext;
};

type SearchRequest = {
  searchQuery: string;
  page?: number;
  signal?: AbortSignal;
  providerContext: ProviderContext;
};

async function fetchPosts(
  url: string,
  signal: AbortSignal | undefined,
  providerContext: ProviderContext,
): Promise<Post[]> {
  const { axios, cheerio } = providerContext;
  const { data } = await axios.get<string>(url, {
    headers: REQUEST_HEADERS,
    signal,
  });
  const $ = cheerio.load(data || "");
  const posts = new Map<string, Post>();

  // Site repeats id="video_preview" on every card; select by class so all cards match.
  $(".video_c").each((_, element) => {
    const card = $(element);
    const anchor = card.find('a[href*="/view/"]').first();
    const rawHref = anchor.attr("href") || "";
    if (!rawHref) return;

    const link = rawHref.startsWith("http")
      ? rawHref
      : new URL(rawHref, BASE_URL).href;
    if (posts.has(link)) return;

    const img = card.find("img").first();
    const image = img.attr("src") || img.attr("data-src") || "";
    const title = (
      card.find(".vidtitle").first().text() ||
      anchor.attr("title") ||
      img.attr("alt") ||
      ""
    ).trim();

    if (!title || !image.startsWith("http")) return;

    posts.set(link, {
      title,
      link,
      image,
      aspectRatio: 16 / 9,
    });
  });

  return [...posts.values()];
}

export const getPosts = async ({
  filter = "",
  page = 1,
  signal,
  providerContext,
}: PostRequest): Promise<Post[]> => {
  try {
    const rawFilter = filter
      ? filter.startsWith("/") ? filter : `/${filter}`
      : "";
    const url =
      page > 1
        ? `${BASE_URL}${rawFilter.replace(/\/+$/, "") || "/latest"}/page/${page}/`
        : `${BASE_URL}${rawFilter || "/"}`;
    return await fetchPosts(url, signal, providerContext);
  } catch (err) {
    throwProviderError("Joysporn", "posts", err);
  }
};

export const getSearchPosts = async ({
  searchQuery,
  page = 1,
  signal,
  providerContext,
}: SearchRequest): Promise<Post[]> => {
  try {
    const trimmed = (searchQuery || "").trim();
    if (!trimmed) return [];
    const resultFrom = (page - 1) * 36 + 1;
    const url = `${BASE_URL}/index.php?do=search&subaction=search&search_start=${page}&full_search=0&result_from=${resultFrom}&story=${encodeURIComponent(trimmed)}`;
    return await fetchPosts(url, signal, providerContext);
  } catch (err) {
    throwProviderError("Joysporn", "search posts", err);
  }
};
