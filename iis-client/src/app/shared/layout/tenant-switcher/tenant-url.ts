/**
 * Where to go when the user picks another tenant in the top bar.
 *
 * A tenant page is kept, minus what belongs to the old tenant: an id and what
 * follows it go, and so do query parameters. Switching from
 * /t/a/patients/17?asNonGolden=true to tenant b gives /t/b/patients, and from
 * /t/a/legacy/fits gives /t/b/legacy/fits. Pages that exist only with an id
 * (a vaccination, a patient's recommendations) give the patient list. From
 * outside a tenant, the tenant list stays the tenant list and anything else
 * gives the tenant's dashboard. tenant-url.spec.ts checks this against every
 * route of the app.
 */

/** Tenant pages that list nothing without an id. */
const DETAIL_ONLY = new Set(['vaccinations', 'recommendation']);

/** Tenant pages whose second segment is still the page, not an id. */
const NESTED = new Set(['legacy']);

export function tenantSwitchCommands(url: string, tenantName: string): string[] {
  const segments = url.split(/[?#]/)[0].split('/').filter((s) => s.length > 0);
  if (segments[0] !== 't' || segments.length < 2) {
    return ['/t', tenantName, segments[0] === 'tenants' ? 'tenants' : 'dashboard'];
  }
  const tail = segments.slice(2);
  if (tail.length === 0) {
    return ['/t', tenantName, 'dashboard'];
  }
  if (DETAIL_ONLY.has(tail[0])) {
    return ['/t', tenantName, 'patients'];
  }
  const page = NESTED.has(tail[0]) ? tail.slice(0, 2) : tail.slice(0, 1);
  return ['/t', tenantName, ...page];
}
