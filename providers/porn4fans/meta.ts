import type { Info, ProviderContext } from "../types";
import { throwProviderError } from "../providerErrors";
import { REQUEST_HEADERS } from "./posts";

function extractField(html: string, key: string): string {
  const match = html.match(new RegExp(`${key}:\\s*'([^']*)'`));
  return match?.[1]?.trim() || "";
}

export async function getMeta({
  link,
  signal,
  providerContext,
}: {
  link: string;
  signal?: AbortSignal;
  providerContext: ProviderContext;
}): Promise<Info> {
  try {
    const { axios, cheerio } = providerContext;
    const { data } = await axios.get<string>(link, {
      headers: REQUEST_HEADERS,
      signal,
    });
    const html = data || "";
    const $ = cheerio.load(html);
    const meta = (property: string) =>
      $(`meta[property="${property}"]`).attr("content")?.trim() ?? "";

    const title =
      extractField(html, "video_title") ||
      meta("og:title") ||
      $("h1").first().text().trim() ||
      "Porn4Fans";
    const image =
      meta("og:image") || extractField(html, "preview_url") || "";
    const synopsis =
      meta("og:description") ||
      $('meta[name="description"]').attr("content")?.trim() ||
      title;

    const rawTags = [
      ...extractField(html, "video_categories").split(","),
      ...extractField(html, "video_tags").split(","),
    ]
      .map((t) => t.trim())
      .filter((t) => t.length > 0);
    const tags = Array.from(new Set(rawTags));

    return {
      title,
      image,
      synopsis,
      imdbId: "",
      type: "movie",
      ...(tags.length > 0 ? { tags } : {}),
      webUrl: link,
      linkList: [
        {
          title: "Watch",
          directLinks: [
            {
              title: "Watch",
              link,
              type: "movie",
            },
          ],
        },
      ],
    };
  } catch (err) {
    throwProviderError("Porn4Fans", "meta", err);
  }
}
