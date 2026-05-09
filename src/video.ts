import ffmpeg from "fluent-ffmpeg";
import { writeFile } from "node:fs/promises";
import path from "node:path";

export interface SceneClip {
  /** Path to the audio file (mp3) for this scene's narration */
  audioPath: string;
  /** Path to the source footage (mp4) */
  footagePath: string;
}

/**
 * Probe the duration (seconds) of a media file.
 */
export function probeDuration(filePath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, data) => {
      if (err) return reject(err);
      const duration = data.format.duration;
      if (typeof duration !== "number") {
        return reject(new Error(`Could not determine duration of ${filePath}`));
      }
      resolve(duration);
    });
  });
}

/**
 * Build one scene segment: trim/loop the footage to the audio's duration,
 * normalize to 1920x1080, and mux the narration as the audio track.
 */
async function buildSceneSegment(clip: SceneClip, outputPath: string): Promise<void> {
  const audioDuration = await probeDuration(clip.audioPath);

  await new Promise<void>((resolve, reject) => {
    ffmpeg()
      .input(clip.footagePath)
      .inputOptions(["-stream_loop", "-1"]) // loop video if shorter than audio
      .input(clip.audioPath)
      .outputOptions([
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-t",
        audioDuration.toString(),
        "-vf",
        "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "23",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-pix_fmt",
        "yuv420p",
        "-shortest",
      ])
      .on("end", () => resolve())
      .on("error", reject)
      .save(outputPath);
  });
}

/**
 * Concatenate built scene segments into the final video using the concat demuxer.
 */
async function concatSegments(segmentPaths: string[], outputPath: string, workDir: string): Promise<void> {
  const listPath = path.join(workDir, "concat-list.txt");
  const listContent = segmentPaths
    .map((p) => `file '${path.resolve(p).replace(/'/g, "'\\''")}'`)
    .join("\n");
  await writeFile(listPath, listContent);

  await new Promise<void>((resolve, reject) => {
    ffmpeg()
      .input(listPath)
      .inputOptions(["-f", "concat", "-safe", "0"])
      .outputOptions(["-c", "copy"])
      .on("end", () => resolve())
      .on("error", reject)
      .save(outputPath);
  });
}

/**
 * Assemble a final video from per-scene narration audio + footage clips.
 */
export async function assembleVideo(
  scenes: SceneClip[],
  outputPath: string,
  workDir: string,
): Promise<void> {
  const segmentPaths: string[] = [];
  for (let i = 0; i < scenes.length; i++) {
    const segPath = path.join(workDir, `segment-${i.toString().padStart(3, "0")}.mp4`);
    await buildSceneSegment(scenes[i], segPath);
    segmentPaths.push(segPath);
  }
  await concatSegments(segmentPaths, outputPath, workDir);
}
