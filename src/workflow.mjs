import { createHash } from 'node:crypto';

export const STATUSES = ['new', 'in_progress', 'completed'];
const clean = v => typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '';
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
export function validate(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { errors: ['Expected an object'] };
  const request = {
    id: clean(raw.id).toUpperCase(), customer: clean(raw.customer),
    origin: clean(raw.origin), destination: clean(raw.destination),
    weightKg: typeof raw.weightKg === 'number' ? raw.weightKg :
      (typeof raw.weightKg === 'string' && /^\d+(\.\d+)?$/.test(raw.weightKg.trim()) ? Number(raw.weightKg) : NaN),
    email: clean(raw.email).toLowerCase()
  };
  const errors = [];
  if (!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(request.id)) errors.push('Invalid request ID');
  for (const field of ['customer','origin','destination']) if (!request[field] || request[field].length > 120) errors.push(`Invalid ${field}`);
  if (request.origin.toLowerCase() === request.destination.toLowerCase()) errors.push('Origin and destination must differ');
  if (!Number.isFinite(request.weightKg) || request.weightKg <= 0 || request.weightKg > 100000) errors.push('Weight must be between 0 and 100000 kg (exclusive of 0)');
  if (request.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(request.email)) errors.push('Invalid email format');
  return { request, errors };
}

export function processBatch(batch, registry = [], now = new Date().toISOString()) {
  if (!Array.isArray(batch) || batch.length > 10000) throw new Error('Input must be an array of at most 10000 requests');
  if (!Array.isArray(registry)) throw new Error('Invalid registry');
  const byId = new Map();
  for (const row of registry) {
    const {request, errors} = validate(row);
    if (errors.length || row.id !== request.id || byId.has(row.id) || !STATUSES.includes(row.status) || row.fingerprint !== hash(request)) throw new Error('Invalid or corrupt registry row');
    byId.set(row.id, {...row});
  }
  const results = [];
  for (const [i, raw] of batch.entries()) {
    const { request, errors } = validate(raw);
    // Never echo arbitrary malformed inputs into reports.
    const id = request && /^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(request.id) ? request.id : null;
    const base = {row: i + 1, id};
    if (errors.length) { results.push({...base, outcome:'invalid', reason:errors.join('; ')}); continue; }
    const fingerprint = hash(request);
    const existing = byId.get(request.id);
    if (existing) {
      const same = fingerprint === existing.fingerprint;
      results.push({...base, outcome: same ? 'duplicate' : 'conflict', reason: same ? 'Identical normalized request already exists' : 'Same ID with changed data; manual review required'});
      continue;
    }
    byId.set(request.id, {...request, status:'new', createdAt:now, fingerprint});
    results.push({...base, outcome:'accepted', reason:'Added to registry'});
  }
  const counts = {accepted:0, duplicate:0, conflict:0, invalid:0};
  for (const r of results) counts[r.outcome]++;
  const next = [...byId.values()];
  const statusCounts = Object.fromEntries(STATUSES.map(s => [s,next.filter(r => r.status === s).length]));
  return {registry:next, report:{generatedAt:now, received:batch.length, counts, registryTotal:next.length, statusCounts, results}};
}

export function updateStatus(registry, id, status) {
  const key = clean(id).toUpperCase();
  if (!STATUSES.includes(status)) throw new Error('Invalid status');
  if (!registry.some(r => r.id === key)) throw new Error('Unknown request ID');
  return registry.map(r => r.id === key ? {...r,status} : r);
}
