import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerAudioTool } from "./tools/lookup.js";
const server = new McpServer({
    name: "anki-mcp-server",
    version: "1.0.0",
});
await registerAudioTool(server);
const transport = new StdioServerTransport();
await server.connect(transport);
