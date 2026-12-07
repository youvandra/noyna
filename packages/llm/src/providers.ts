// Providers behind `complete` (D7). `cli` runs any command that reads the prompt on stdin and
// prints JSON; the others are switched on by env once configured.
import { spawn } from "node:child_process";

export type Raw = { text: string; costUsd: number };
export type Provider = (prompt: string, timeoutMs: number) => Promise<Raw>;

export class ProviderError extends Error {}

/** Runs `command` through the shell, prompt on stdin, and returns stdout. */
export function cliProvider(command: string): Provider {
  return (prompt, timeoutMs) =>
    new Promise((resolve, reject) => {
      // Its own process group, so a timeout kills everything the shell started (a pipeline, or
      // `cd x && cmd`), not only `sh`; a survivor would keep spending after the call failed.
      const child = spawn("sh", ["-c", command], { stdio: ["pipe", "pipe", "pipe"], detached: true });
      let out = "";
      let err = "";
      const timer = setTimeout(() => {
        try {
          if (child.pid) process.kill(-child.pid, "SIGKILL");
        } catch {
          child.kill("SIGKILL"); // the group is already gone, or this platform has none
        }
        reject(new ProviderError(`timed out after ${timeoutMs} ms`));
      }, timeoutMs);
      child.stdout.on("data", (d: Buffer) => {
        out += d.toString();
      });
      child.stderr.on("data", (d: Buffer) => {
        err += d.toString();
      });
      child.on("error", (e) => {
        clearTimeout(timer);
        reject(new ProviderError(e.message));
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        if (code !== 0) reject(new ProviderError(`exit ${code}: ${err.slice(0, 200)}`));
        else resolve(unwrap(out));
      });
      // A command that exits without reading stdin closes the pipe; its exit code is reported on
      // "close", so the write's EPIPE must not escape as an unhandled error.
      child.stdin.on("error", () => {});
      child.stdin.end(prompt);
    });
}

/**
 * Some commands print the answer inside an envelope: `{ "result": "<text>", "total_cost_usd": n }`.
 * Plain JSON passes through with cost 0.
 */
export function unwrap(stdout: string): Raw {
  const trimmed = stdout.trim();
  try {
    const env = JSON.parse(trimmed) as unknown;
    if (env && typeof env === "object" && "result" in env && typeof env.result === "string") {
      const cost = "total_cost_usd" in env && typeof env.total_cost_usd === "number" ? env.total_cost_usd : 0;
      return { text: env.result, costUsd: cost };
    }
  } catch {
    // Not an envelope: the text itself should hold the JSON object.
  }
  return { text: trimmed, costUsd: 0 };
}

/** First balanced `{...}` object in `text` (answers sometimes come in a code fence). */
export function firstObject(text: string): unknown {
  const start = text.indexOf("{");
  if (start === -1) throw new ProviderError("no JSON object in the answer");
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return JSON.parse(text.slice(start, i + 1));
  }
  throw new ProviderError("unterminated JSON object in the answer");
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Any OpenAI-compatible chat endpoint (a self-hosted model server, a gateway): one user message,
 * JSON asked for, reasoning off where the server supports the switch. Self-hosted, so cost 0.
 */
export function openaiProvider(
  baseUrl: string,
  model: string,
  apiKey?: string,
  fetcher: Fetch = fetch,
): Provider {
  const url = `${baseUrl.replace(/\/+$/, "")}/chat/completions`;
  return async (prompt, timeoutMs) => {
    let res: Response;
    try {
      res = await fetcher(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: prompt }],
          temperature: 0.2,
          max_tokens: 800,
          response_format: { type: "json_object" },
          chat_template_kwargs: { enable_thinking: false },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      throw new ProviderError(
        (e as Error).name === "TimeoutError" ? `timed out after ${timeoutMs} ms` : (e as Error).message,
      );
    }
    const body = await res.text();
    if (!res.ok) throw new ProviderError(`HTTP ${res.status}: ${body.slice(0, 200)}`);
    const content = (JSON.parse(body) as { choices?: { message?: { content?: string | null } }[] })
      .choices?.[0]?.message?.content;
    if (!content) throw new ProviderError("empty answer");
    // A reasoning model may still think aloud first; its braces must not be read as the answer.
    return { text: content.replace(/<think>[\s\S]*?<\/think>/g, "").trim(), costUsd: 0 };
  };
}

export function providerFromEnv(env: Record<string, string | undefined> = process.env): Provider | null {
  const name = env.LLM_PROVIDER ?? "none";
  if (name === "openai") {
    if (!env.LLM_BASE_URL || !env.LLM_MODEL)
      throw new Error("LLM_PROVIDER=openai needs LLM_BASE_URL and LLM_MODEL");
    return openaiProvider(env.LLM_BASE_URL, env.LLM_MODEL, env.LLM_API_KEY);
  }
  if (name === "cli") {
    if (!env.LLM_COMMAND) throw new Error("LLM_PROVIDER=cli needs LLM_COMMAND");
    return cliProvider(env.LLM_COMMAND);
  }
  if (name === "none") return null;
  if (name === "anthropic-api" || name === "bedrock") {
    // Stubs (D7): wired once a key exists; until then every call falls back to rules.
    return async () => {
      throw new ProviderError(`${name} provider is not configured yet`);
    };
  }
  throw new Error(`unknown LLM_PROVIDER ${name}`);
}
