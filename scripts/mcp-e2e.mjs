// End-to-end test: connects as a real MCP client and actually calls the
// `directions` tool for a real Israeli origin/destination, asserting a
// non-empty route comes back. This exercises the full path, including the
// upstream Bus Nearby API.
//
// Usage: node scripts/mcp-e2e.mjs [url]   (default http://localhost:8000/mcp)

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const url = process.argv[2] || "http://localhost:8000/mcp";

// Tel Aviv -> Jerusalem, in the tool's "address::lat,lng" format.
const FROM = "Tel Aviv::32.0853,34.7818";
const TO = "Jerusalem::31.7683,35.2137";

function textOf(result) {
  const parts = (result?.content || []).map((c) =>
    c?.type === "text" ? c.text : JSON.stringify(c),
  );
  return parts.join("\n");
}

const transport = new StreamableHTTPClientTransport(new URL(url));
const client = new Client({ name: "ci-e2e", version: "0.0.0" }, { capabilities: {} });

try {
  await client.connect(transport);

  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const result = await client.callTool({
        name: "directions",
        arguments: { fromPlace: FROM, toPlace: TO, locale: "en" },
      });
      if (result?.isError) throw new Error("tool returned isError: " + textOf(result));
      const text = textOf(result);
      if (!text.trim()) throw new Error("empty directions result");
      console.log(`e2e directions OK (attempt ${attempt}), length ${text.length}`);
      console.log(text.slice(0, 500));
      await client.close();
      process.exit(0);
    } catch (e) {
      lastErr = e;
      console.error(`attempt ${attempt} failed:`, e?.message || e);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  console.error("FAIL - directions e2e failed after retries:", lastErr?.message || lastErr);
  process.exit(1);
} catch (err) {
  console.error("FAIL - MCP client error:", err?.message || err);
  process.exit(1);
}
