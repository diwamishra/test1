import "dotenv/config";

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const config = {
  anthropicApiKey: () => required("ANTHROPIC_API_KEY"),
  elevenLabs: () => ({
    apiKey: required("ELEVENLABS_API_KEY"),
    voiceId: process.env.ELEVENLABS_VOICE_ID ?? "21m00Tcm4TlvDq8ikWAM",
  }),
  pexelsApiKey: () => required("PEXELS_API_KEY"),
  youtube: () => ({
    clientId: required("YOUTUBE_CLIENT_ID"),
    clientSecret: required("YOUTUBE_CLIENT_SECRET"),
    tokenPath: process.env.YOUTUBE_TOKEN_PATH ?? "./youtube-token.json",
  }),
};
