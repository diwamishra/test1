import { writeFile } from "node:fs/promises";
import { config } from "./config.js";

interface PexelsVideoFile {
  link: string;
  width: number;
  height: number;
  quality: string;
  file_type: string;
}

interface PexelsVideo {
  id: number;
  duration: number;
  video_files: PexelsVideoFile[];
}

interface PexelsSearchResponse {
  videos: PexelsVideo[];
}

export async function fetchFootage(query: string, outputPath: string): Promise<void> {
  const apiKey = config.pexelsApiKey();
  const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&per_page=5&orientation=landscape`;

  const searchResp = await fetch(url, { headers: { Authorization: apiKey } });
  if (!searchResp.ok) {
    throw new Error(`Pexels search failed (${searchResp.status}): ${await searchResp.text()}`);
  }
  const data = (await searchResp.json()) as PexelsSearchResponse;
  if (data.videos.length === 0) {
    throw new Error(`No Pexels videos found for query: ${query}`);
  }

  const video = data.videos[0];
  const file = pickBestFile(video.video_files);
  if (!file) {
    throw new Error(`No usable mp4 file in Pexels video ${video.id}`);
  }

  const dlResp = await fetch(file.link);
  if (!dlResp.ok) {
    throw new Error(`Footage download failed (${dlResp.status})`);
  }
  await writeFile(outputPath, Buffer.from(await dlResp.arrayBuffer()));
}

function pickBestFile(files: PexelsVideoFile[]): PexelsVideoFile | undefined {
  const mp4s = files.filter((f) => f.file_type === "video/mp4");
  // Prefer 1920x1080 if available, else next-largest
  const hd = mp4s.find((f) => f.width === 1920 && f.height === 1080);
  if (hd) return hd;
  return mp4s.sort((a, b) => b.width * b.height - a.width * a.height)[0];
}
