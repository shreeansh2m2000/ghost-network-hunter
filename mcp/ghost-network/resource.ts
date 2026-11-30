// mcp/ghost-network/resource.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const LEGAL_FACTS_PATH = resolve(__dirname, "../../.kiro/steering/legal-and-letters.md");
const LEGAL_FACTS_CONTENT = readFileSync(LEGAL_FACTS_PATH, "utf-8");

export function registerLegalFactsResource(server: McpServer): void {
  server.resource(
    "legal-facts",
    "ghost-network://legal-facts",
    {
      mimeType: "text/markdown",
      description:
        "The only statute citations, phone numbers, and regulatory facts this agent is permitted " +
        "to include in a drafted letter. Contains: disclaimer text, No Surprises Act facts " +
        "(42 U.S.C. § 300gg-115), plan-type scope table (§ 300gg-115 applies ONLY to employer " +
        "and marketplace plans — NOT to Medicare Advantage or Medicaid), three letter template " +
        "descriptions, LetterContext required fields, and letter builder rules. " +
        "Read this resource before calling draft_letter.",
    },
    async () => ({
      contents: [
        {
          uri: "ghost-network://legal-facts",
          mimeType: "text/markdown",
          text: LEGAL_FACTS_CONTENT,
        },
      ],
    }),
  );
}
