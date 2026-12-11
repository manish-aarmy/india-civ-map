// Starts the MCP server over stdio with the official client and checks tools, sources and refusals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const call = async (c, name, args) => JSON.parse((await c.callTool({ name, arguments: args })).content[0].text);

test('civic MCP server over stdio', async () => {
  const c = new Client({ name: 'test', version: '0' });
  await c.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(HERE, '../mcp/server.mjs'), '--stdio'], env: { ...process.env, CIVIC_QUIET: '1' } }));
  const { tools } = await c.listTools();
  assert.deepEqual(tools.map(t => t.name).sort(), ['compare_districts', 'find_district', 'find_schemes', 'get_district', 'get_offices', 'grievance_route', 'list_sources', 'rank_districts', 'rti_draft', 'rti_steps']);
  const f = await call(c, 'find_district', { query: 'Nashik' });
  assert.equal(f.status, 'found'); assert.equal(f.district.code, 487);
  const d = await call(c, 'get_district', { code: 487, metrics: ['literacy', 'tap'] });
  const lit = d.facts.find(x => x.id === 'literacy');
  assert.equal(lit.value, 82.3); assert.match(lit.source, /Census of India 2011/); assert.equal(lit.year, '2011');
  assert.match(d.notice, /Not an official Government of India product/);
  const o = await call(c, 'get_offices', { code: 490 });
  assert.ok(!/\b[6-9]\d{9}\b/.test(JSON.stringify(o)), 'no personal phone numbers');
  assert.ok(!JSON.stringify(o).includes('@'), 'no emails');
  const g = await call(c, 'grievance_route', { code: 487 });
  assert.match(JSON.stringify(g), /pgportal\.gov\.in/);
  const r = await call(c, 'find_district', { query: 'caste population of Agra' });
  assert.equal(r.refused, true);
  const k = await call(c, 'rank_districts', { metric: 'literacy', state: 'Bihar', order: 'bottom', n: 3 });
  assert.equal(k.districts.length, 3); assert.match(k.source, /Census/);
  await c.close();
});
