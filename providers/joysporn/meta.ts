import type { Info, ProviderContext } from "../types";
import { throwProviderError } from "../providerErrors";
import { REQUEST_HEADERS } from "./posts";

function thumbFromId(rawId: string | undefined): string {
  const id = Number(rawId);
  if (!Number.isFinite(id) || id <= 0) return "";
  const bucket = Math.floor(id / 1000) * 1000;
  return `https://img.joysporn.com/contents/videos_screenshots/${bucket}/${id}/600x338/1.jpg`;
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
    const $ = cheerio.load(data || "");

    const title = $("h1").first().text().trim() || "Joysporn";
    const synopsis =
      $('meta[name="description"]').attr("content")?.trim() || title;
    const image =
      thumbFromId($("#dnmc").attr("data-id")) ||
      $('meta[property="og:image"]').attr("content")?.trim() ||
      "";

    const tags = Array.from(
      new Set(
        $(".tagl a")
          .map((_, el) => $(el).text().trim())
          .get()
          .filter((t) => t.length > 0),
      ),
    );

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
    throwProviderError("Joysporn", "meta", err);
  }
}
