import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { generateScript } from "./script.js";
import { synthesizeSpeech } from "./tts.js";
import { fetchFootage } from "./footage.js";
import { assembleVideo, type SceneClip } from "./video.js";
import { uploadToYouTube } from "./upload.js";

interface Args {
  topic: string;
  outDir: string;
  upload: boolean;
  privacy: "private" | "unlisted" | "public";
}

async function main() {
  const argv = (await yargs(hideBin(process.argv))
    .option("topic", {
      type: "string",
      demandOption: true,
      describe: "Video topic / brief",
    })
    .option("outDir", {
      type: "string",
      default: "./outputs",
      describe: "Directory for intermediate and final files",
    })
    .option("upload", {
      type: "boolean",
      default: false,
      describe: "Upload the finished video to YouTube",
    })
    .option("privacy", {
      type: "string",
      choices: ["private", "unlisted", "public"] as const,
      default: "private" as const,
      describe: "YouTube privacy status when --upload is set",
    })
    .help()
    .parseAsync()) as unknown as Args;

  const runId = new Date().toISOString().replace(/[:.]/g, "-");
  const workDir = path.join(argv.outDir, runId);
  await mkdir(workDir, { recursive: true });

  console.log(`[1/5] Generating script for topic: ${argv.topic}`);
  const script = await generateScript(argv.topic);
  await writeFile(path.join(workDir, "script.json"), JSON.stringify(script, null, 2));
  console.log(`      Title: ${script.title}`);
  console.log(`      ${script.scenes.length} scenes`);

  console.log(`[2/5] Synthesizing narration (${script.scenes.length} clips)`);
  const audioPaths: string[] = [];
  for (let i = 0; i < script.scenes.length; i++) {
    const audioPath = path.join(workDir, `scene-${i.toString().padStart(3, "0")}.mp3`);
    await synthesizeSpeech(script.scenes[i].narration, audioPath);
    audioPaths.push(audioPath);
  }

  console.log(`[3/5] Fetching stock footage`);
  const footagePaths: string[] = [];
  for (let i = 0; i < script.scenes.length; i++) {
    const footagePath = path.join(workDir, `footage-${i.toString().padStart(3, "0")}.mp4`);
    await fetchFootage(script.scenes[i].visualQuery, footagePath);
    footagePaths.push(footagePath);
  }

  console.log(`[4/5] Assembling video`);
  const finalPath = path.join(workDir, "final.mp4");
  const clips: SceneClip[] = audioPaths.map((audioPath, i) => ({
    audioPath,
    footagePath: footagePaths[i],
  }));
  await assembleVideo(clips, finalPath, workDir);
  console.log(`      Final video: ${finalPath}`);

  if (argv.upload) {
    console.log(`[5/5] Uploading to YouTube (${argv.privacy})`);
    const result = await uploadToYouTube({
      videoPath: finalPath,
      title: script.title,
      description: script.description,
      tags: script.tags,
      privacyStatus: argv.privacy,
    });
    console.log(`      Uploaded: ${result.url}`);
  } else {
    console.log(`[5/5] Skipping upload (use --upload to publish)`);
  }
}

main().catch((err) => {
  console.error("Pipeline failed:", err);
  process.exit(1);
});
