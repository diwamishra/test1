import { google } from "googleapis";
import { createReadStream } from "node:fs";
import { getAuthorizedClient } from "./auth.js";

export interface UploadOptions {
  videoPath: string;
  title: string;
  description: string;
  tags: string[];
  /** "private" | "unlisted" | "public" — default "private" */
  privacyStatus?: "private" | "unlisted" | "public";
  /** YouTube category ID; 22 = "People & Blogs" (broad default) */
  categoryId?: string;
}

export interface UploadResult {
  videoId: string;
  url: string;
}

export async function uploadToYouTube(opts: UploadOptions): Promise<UploadResult> {
  const auth = await getAuthorizedClient();
  const youtube = google.youtube({ version: "v3", auth });

  const res = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: opts.title,
        description: opts.description,
        tags: opts.tags,
        categoryId: opts.categoryId ?? "22",
      },
      status: {
        privacyStatus: opts.privacyStatus ?? "private",
        selfDeclaredMadeForKids: false,
      },
    },
    media: { body: createReadStream(opts.videoPath) },
  });

  const videoId = res.data.id;
  if (!videoId) throw new Error("YouTube response missing video id");
  return { videoId, url: `https://youtu.be/${videoId}` };
}
