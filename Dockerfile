# Wraps the stdio-only busnearby-mcp server with supergateway,
# exposing it over Streamable HTTP so it can be consumed as a
# remote MCP connector (e.g. from claude.ai).

FROM node:20-slim

# git is needed to fetch the MCP server source
RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Build busnearby-mcp from source.
# NOTE: this tracks the default branch at build time. For reproducible
# builds, replace the clone with a specific commit (git checkout <sha>).
RUN git clone --depth 1 https://github.com/Shmuelmb/busnearby-mcp.git

WORKDIR /app/busnearby-mcp
RUN npm install && npm run build

# supergateway: stdio -> Streamable HTTP bridge
RUN npm install -g supergateway

# Render injects $PORT at runtime; default to 8000 for local runs.
ENV PORT=8000
EXPOSE 8000

# cwd is /app/busnearby-mcp, so "node dist/main.js" resolves correctly.
# supergateway spawns that stdio server and exposes it at /mcp.
CMD ["sh", "-c", "supergateway --stdio 'node dist/main.js' --outputTransport streamableHttp --streamableHttpPath /mcp --port ${PORT:-8000}"]
