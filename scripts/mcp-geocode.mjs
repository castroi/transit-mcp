// Verifies the geocoder (now OpenStreetMap Nominatim) resolves a real
// Israeli address to coordinates in the expected area. Runs against the
// live container as an MCP client. Exits non-zero on failure.
//
// Usage: node scripts/mcp-geocode.mjs [url]   (default http://localhost:8000/mcp)

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const url = process.argv[2] || "http://localhost:8000/mcp";
const QUERY = "חורב 2 חיפה";
// Haifa region bounding box (WGS84), deliberately generous.
const LAT = [32.6, 33.0];
const LNG = [34.8, 35.2];

function parse(result) {
  const text = (result?.content || [])
    .map((c) => (c?.type === "text" ? c.text : ""))
    .join("\n");
  return JSON.parse(text);
}

const transport = new StreamableHTTPClientTransport(new URL(url));
const client = new Client({ name: "ci-geocode", version: "0.0.0" }, { capabilities: {} });

try {
  await client.connect(transport);

  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const result = await client.callTool({
        name: "geocode",
        arguments: { locale: "he", query: QUERY },
      });
      if (result?.isError) throw new Error("tool returned isError: " + JSON.stringify(result.content));
      const arr = parse(result);
      if (!Array.isArray(arr) || arr.length === 0) throw new Error("no results returned");
      const { lat, lng, description } = arr[0];
      console.log(`geocode "${QUERY}" -> ${description} (${lat}, ${lng})`);
      if (lat < LAT[0] || lat > LAT[1] || lng < LNG[0] || lng > LNG[1]) {
        throw new Error(`coordinates outside expected Haifa range: ${lat},${lng}`);
      }
      console.log("OK - geocode returned coordinates in the expected area.");
      await client.close();
      process.exit(0);
    } catch (e) {
      lastErr = e;
      console.error(`attempt ${attempt} failed:`, e?.message || e);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  console.error("FAIL - geocode failed after retries:", lastErr?.message || lastErr);
  process.exit(1);
} catch (err) {
  console.error("FAIL - MCP client error:", err?.message || err);
  process.exit(1);
}
