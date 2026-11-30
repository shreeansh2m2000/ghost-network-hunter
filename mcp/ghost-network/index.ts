// mcp/ghost-network/index.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  registerSearchProvidersTool,
  registerGetProviderTool,
  registerDeriveStatusTool,
  registerGhostRateTool,
  registerNextBusinessDayTool,
  registerDraftLetterTool,
} from "./tools";
import { registerLegalFactsResource } from "./resource";

const server = new McpServer({ name: "ghost-network", version: "1.0.0" });

registerSearchProvidersTool(server);
registerGetProviderTool(server);
registerDeriveStatusTool(server);
registerGhostRateTool(server);
registerNextBusinessDayTool(server);
registerDraftLetterTool(server);
registerLegalFactsResource(server);

const transport = new StdioServerTransport();
await server.connect(transport);
