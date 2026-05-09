import Anthropic from "@anthropic-ai/sdk";
import { config } from "./config.js";

export interface VideoScript {
  title: string;
  description: string;
  tags: string[];
  scenes: Scene[];
}

export interface Scene {
  narration: string;
  visualQuery: string;
}

const SYSTEM_PROMPT = `You are a YouTube content writer. Given a topic, produce a short-form video script (60-90 seconds when spoken at a natural pace).

Output a JSON object with this exact shape:
{
  "title": "compelling YouTube title under 100 chars",
  "description": "2-3 sentence description with a clear hook",
  "tags": ["array", "of", "5-10", "lowercase", "tags"],
  "scenes": [
    {
      "narration": "one sentence to read aloud",
      "visualQuery": "2-4 word search query for stock footage that visually matches this sentence"
    }
  ]
}

Rules:
- 6-10 scenes total
- Each narration sentence reads cleanly aloud — no markdown, no parentheticals, no stage directions
- visualQuery must be concrete and searchable on stock footage sites (e.g., "ocean waves sunset", not "feeling of vastness")
- No intro/outro filler — every scene advances the topic`;

export async function generateScript(topic: string): Promise<VideoScript> {
  const client = new Anthropic({ apiKey: config.anthropicApiKey() });

  const response = await client.messages.create({
    model: "claude-opus-4-7",
    max_tokens: 4096,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    output_config: {
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            description: { type: "string" },
            tags: { type: "array", items: { type: "string" } },
            scenes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  narration: { type: "string" },
                  visualQuery: { type: "string" },
                },
                required: ["narration", "visualQuery"],
                additionalProperties: false,
              },
            },
          },
          required: ["title", "description", "tags", "scenes"],
          additionalProperties: false,
        },
      },
    },
    messages: [{ role: "user", content: `Topic: ${topic}` }],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("No text block in Claude response");
  }
  return JSON.parse(textBlock.text) as VideoScript;
}
