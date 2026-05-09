import { google } from "googleapis";
import { OAuth2Client } from "google-auth-library";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { URL } from "node:url";
import { config } from "./config.js";

const SCOPES = ["https://www.googleapis.com/auth/youtube.upload"];
const REDIRECT_PORT = 4321;
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}/oauth2callback`;

/**
 * Returns an authorized OAuth2Client. If no cached token exists, runs the
 * loopback OAuth flow (opens browser, captures code on localhost).
 */
export async function getAuthorizedClient(): Promise<OAuth2Client> {
  const { clientId, clientSecret, tokenPath } = config.youtube();
  const client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI);

  try {
    const tokenJson = await readFile(tokenPath, "utf-8");
    client.setCredentials(JSON.parse(tokenJson));
    return client;
  } catch {
    // No cached token — fall through to interactive flow.
  }

  const authUrl = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
  });

  console.log("\nOpen this URL in a browser to authorize the app:\n");
  console.log(authUrl);
  console.log("\nWaiting for callback...");

  const code = await waitForOAuthCode();
  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);

  await writeFile(tokenPath, JSON.stringify(tokens, null, 2));
  console.log(`Token saved to ${tokenPath}`);

  return client;
}

function waitForOAuthCode(): Promise<string> {
  return new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      try {
        const url = new URL(req.url ?? "/", `http://localhost:${REDIRECT_PORT}`);
        if (url.pathname !== "/oauth2callback") {
          res.statusCode = 404;
          res.end("Not found");
          return;
        }
        const code = url.searchParams.get("code");
        const err = url.searchParams.get("error");
        if (err || !code) {
          res.statusCode = 400;
          res.end(`OAuth error: ${err ?? "no code"}`);
          server.close();
          reject(new Error(err ?? "No code in callback"));
          return;
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", "text/html");
        res.end("<h1>Authorized.</h1><p>You can close this tab.</p>");
        server.close();
        resolve(code);
      } catch (e) {
        server.close();
        reject(e);
      }
    });
    server.listen(REDIRECT_PORT);
  });
}

// Allow `npm run auth` to bootstrap the token file directly.
if (import.meta.url === `file://${process.argv[1]}`) {
  getAuthorizedClient().then(
    () => {
      console.log("Authorization complete.");
      process.exit(0);
    },
    (err) => {
      console.error("Authorization failed:", err);
      process.exit(1);
    },
  );
}
