# Wraps the stdio-only busnearby-mcp server with supergateway,
# exposing it over Streamable HTTP so it can be consumed as a
# remote MCP connector (e.g. from claude.ai).

FROM node:20-slim

# git is needed to fetch the MCP server source
RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Build busnearby-mcp from source, pinned to a specific commit for
# reproducibility.
ARG BUSNEARBY_COMMIT=f400006d8a1d295268e6ec9da84a185ef87265da
RUN git clone https://github.com/Shmuelmb/busnearby-mcp.git \
 && git -C busnearby-mcp checkout "${BUSNEARBY_COMMIT}"

# Overlay our geocoder: upstream's /geocode is CAPTCHA-protected (403 from
# any server). patches/geocode.ts swaps it for OpenStreetMap Nominatim.
COPY patches/geocode.ts /app/busnearby-mcp/src/api/geocode.ts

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
