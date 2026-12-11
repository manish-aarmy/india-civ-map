# @voiceless/civic-tools

Read-only civic data tools over [My District](https://map.voiceless.in)'s open data (790 districts). The same code runs in the browser chat (`/chat/`), the eval, and an MCP server.

AI-built and may have mistakes. Not an official Government of India product. Government data only. No caste, religion, crime or affidavit data. Contacts are office-level only.

```
npm i
npm run mcp:stdio                     # MCP over stdio
npm run mcp:http                      # Streamable HTTP at http://127.0.0.1:8787/mcp (+ /healthz)
node mcp/server.mjs --http --data https://map.voiceless.in
CIVIC_QUIET=1 npm test
```

Tools: find_district, get_district, compare_districts, rank_districts, find_schemes, grievance_route, get_offices, rti_steps, rti_draft, list_sources. Each fact carries its source, year and source URL.

`src/helpline-*.js` are vendored unchanged from my-district-helpline (`src/tools.js`, `src/resolve.js`). Licence: MIT (same as the site).
