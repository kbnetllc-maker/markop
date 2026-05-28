import Anthropic from "@anthropic-ai/sdk"
import fs from "fs"
import path from "path"

// Claude Code injects ANTHROPIC_API_KEY="" into child processes, overriding .env.local.
// Read directly from the file when the env var is blank.
function readKeyFromEnvLocal(): string | undefined {
  try {
    const content = fs.readFileSync(path.join(process.cwd(), ".env.local"), "utf8")
    return content.match(/^ANTHROPIC_API_KEY=(.+)$/m)?.[1]?.trim()
  } catch {
    return undefined
  }
}

export function getAnthropicClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY || readKeyFromEnvLocal()
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not configured")
  return new Anthropic({ apiKey, baseURL: "https://api.anthropic.com" })
}

export const MODEL = "claude-sonnet-4-6"
