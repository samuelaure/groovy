// legacy-api and new-api each own an independent database (see
// docs/architecture.md), so their auto-assigned ids diverge from the
// first record onward - comparing them directly would fail on data that
// has nothing to do with contract compliance. Every id-shaped field is
// normalized to a placeholder before the two systems' responses are
// deep-compared; everything else (status, business field values, error
// shapes) must match exactly.
const ID_FIELDS = new Set(['id', 'productId', 'customerId']);

export function normalizeIds(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(normalizeIds);
  }
  if (value !== null && typeof value === 'object') {
    const normalized: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(
      value as Record<string, unknown>,
    )) {
      normalized[key] = ID_FIELDS.has(key) ? '<id>' : normalizeIds(entry);
    }
    return normalized;
  }
  return value;
}
