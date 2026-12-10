#!/usr/bin/env node
// Civic MCP server: exposes @voiceless/civic-tools as MCP tools, so Voiceless Bots (Rakazo) or any
// MCP client can answer from My District's government data with sources.
//
//   node mcp/server.mjs --stdio                                   # local / admin-added stdio server
//   node mcp/server.mjs --http --port 8787 [--host 127.0.0.1]     # Streamable HTTP at /mcp (put HTTPS in front)
//   --data <dir|url>   site root with api/v1 and data/ (default: this repo; or https://map.voiceless.in)
//
// Read-only. No keys. Logs hold counts and timings only, never arguments or results.
// Every result carries the dataset/year per figure and the AI-built / not-official notice.
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { DataSource } from '../src/data.js';
import { ChatTools, TOOL_DEFS, runTool } from '../src/tools.js';
import { classify } from '../src/guards.js';
import { t } from '../src/i18n.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const DATA = arg('--data', process.env.CIVIC_DATA || path.resolve(HERE, '../..'));
const NOTICE = 'AI-built and AI-developed: may have mistakes. Not an official Government of India product. Check figures at the named government source before relying on them.';
const INSTRUCTIONS = `Civic data for India's 790 districts from My District (map.voiceless.in). Rules for the assistant using these tools:
answer only from tool results; quote every figure with its source dataset and year; if a tool does not have the answer, say so and point to the official portal;
never give caste, religion, crime or election-affidavit data; give office-level contacts only (never officer or politician names or personal numbers);
always remind users the data is AI-compiled, may have mistakes, and is not an official Government of India service.`;

const remote = /^https?:\/\//.test(DATA);
const data = new DataSource(remote ? { base: DATA } : { loader: async rel => JSON.parse(await readFile(path.join(DATA, rel), 'utf8')) });
const tools = new ChatTools(data);
const log = (...a) => { if (!process.env.CIVIC_QUIET) process.stderr.write(a.join(' ') + '\n'); };

export function buildServer() {
  const server = new Server({ name: 'voiceless-civic-data', version: '0.1.0' }, { capabilities: { tools: {} }, instructions: INSTRUCTIONS });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOL_DEFS.map(d => ({ name: d.name, description: d.description, inputSchema: d.parameters, annotations: { readOnlyHint: true, openWorldHint: false } })),
  }));
  server.setRequestHandler(CallToolRequestSchema, async req => {
    const t0 = Date.now();
    const { name, arguments: args = {} } = req.params;
    const text = Object.values(args).flat().filter(v => typeof v === 'string').join(' ');
    if (classify(text) === 'blocked') return { content: [{ type: 'text', text: JSON.stringify({ refused: true, message: t('en', 'blocked'), notice: NOTICE }) }] };
    const out = await runTool(tools, name, args);
    log(`tool=${name} ok=${!out?.error} ms=${Date.now() - t0}`);
    return { isError: !!out?.error, content: [{ type: 'text', text: JSON.stringify({ ...out, notice: NOTICE }) }] };
  });
  return server;
}

async function startHttp() {
  const port = Number(arg('--port', process.env.PORT || 8787)), host = arg('--host', process.env.HOST || '127.0.0.1');
  const hits = new Map(); // ip -> [count, windowStart]; in memory only
  const LIMIT = Number(process.env.CIVIC_RPM || 60);
  http.createServer(async (req, res) => {
    if (req.url === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
    if (!req.url.startsWith('/mcp')) { res.writeHead(404); return res.end(); }
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const now = Date.now(), h = hits.get(ip) || [0, now];
    if (now - h[1] > 60000) { h[0] = 0; h[1] = now; }
    if (++h[0] > LIMIT) { hits.set(ip, h); res.writeHead(429, { 'retry-after': '60' }); return res.end('rate limited'); }
    hits.set(ip, h);
    if (hits.size > 50000) hits.clear();
    if (req.method !== 'POST') { res.writeHead(405, { allow: 'POST' }); return res.end(); }
    let body = '';
    for await (const c of req) { body += c; if (body.length > 64 * 1024) { res.writeHead(413); return res.end(); } }
    let json; try { json = JSON.parse(body); } catch { res.writeHead(400); return res.end('bad json'); }
    const server = buildServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => { transport.close(); server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, json);
  }).listen(port, host, () => log(`civic MCP (Streamable HTTP) on http://${host}:${port}/mcp, data: ${remote ? DATA : 'local files'}`));
}

if (process.argv.includes('--http')) await startHttp();
else { await buildServer().connect(new StdioServerTransport()); log('civic MCP on stdio'); }
