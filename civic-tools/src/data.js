// Read-only access to My District's own published JSON (same files the map and /api/v1/ use).
// In the browser it fetches relative to the site root; in Node (eval, tests) pass a loader that reads files.
// Nothing about the person chatting is ever passed to this module.

export class DataSource {
  /** @param {{base?: string, loader?: (rel: string) => Promise<any>}} opts */
  constructor({ base = '..', loader = null } = {}) {
    this.base = base.replace(/\/$/, '');
    this.loader = loader || (async rel => {
      const r = await fetch(`${this.base}/${rel}`, { headers: { accept: 'application/json' } });
      if (!r.ok) throw new Error(`data ${rel}: HTTP ${r.status}`);
      return r.json();
    });
    this.cache = new Map();
  }
  get(rel) {
    if (!this.cache.has(rel)) this.cache.set(rel, this.loader(rel).catch(e => { this.cache.delete(rel); throw e; }));
    return this.cache.get(rel);
  }
  meta() { return this.get('api/v1/meta.json'); }
  async districtIndex() { return (await this.get('api/v1/districts.json')).districts; }
  district(code) {
    const n = Number(code);
    if (!Number.isInteger(n) || n < 1 || n > 2000) return Promise.reject(new Error('bad district code'));
    return this.get(`api/v1/district/${n}.json`);
  }
  async states() { return (await this.get('api/v1/states.json')).states; }
  async contacts(stateCode) { try { return await this.get(`data/contact/${Number(stateCode)}.json`); } catch { return null; } }
  act() { return this.get('data/act.json'); }
  schemes() { return this.get('data/schemes.json'); }
}
