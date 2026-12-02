// Connects to the running MCP server as a real MCP client (official SDK),
// performs the initialize handshake over Streamable HTTP, and verifies the
// expected tools are exposed. Exits non-zero on any failure.
//
// Usage: node scripts/mcp-smoke.mjs [url]   (default http://localhost:8000/mcp)

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const url = process.argv[2] || "http://localhost:8000/mcp";
const REQUIRED_TOOLS = ["geocode", "directions"];

const transport = new StreamableHTTPClientTransport(new URL(url));
const client = new Client(
  { name: "ci-smoke", version: "0.0.0" },
  { capabilities: {} },
);

try {
  await client.connect(transport); // runs initialize + initialized
  const { tools } = await client.listTools();
  const names = tools.map((t) => t.name);
  console.log("Server tools:", names.join(", ") || "(none)");

  const missing = REQUIRED_TOOLS.filter((t) => !names.includes(t));
  if (missing.length) {
    console.error("FAIL - missing required tools:", missing.join(", "));
    process.exit(1);
  }
  console.log("OK - MCP handshake succeeded and required tools are present.");
  await client.close();
  process.exit(0);
} catch (err) {
  console.error("FAIL - MCP client error:", err?.message || err);
  process.exit(1);
}
