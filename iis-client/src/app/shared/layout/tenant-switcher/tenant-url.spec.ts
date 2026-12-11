import {tenantSwitchCommands} from './tenant-url';

describe('tenantSwitchCommands', () => {
  const to = (url: string) => tenantSwitchCommands(url, 'b').join('/').replace(/^\//, '');

  it('keeps a tenant page, without its id and query', () => {
    expect(to('/t/a/patients')).toBe('t/b/patients');
    expect(to('/t/a/patients/17?asNonGolden=true')).toBe('t/b/patients');
    expect(to('/t/a/organizations/5')).toBe('t/b/organizations');
    expect(to('/t/a/messages#top')).toBe('t/b/messages');
  });

  it('keeps every page listed in the sidebar', () => {
    for (const page of ['dashboard', 'tenants', 'patients', 'organizations', 'messages', 'pop', 'fhir-messaging', 'wsdl',
      'fhir-rest-test-client', 'v2-to-fhir', 'sh-link', 'clvr', 'subscription']) {
      expect(to(`/t/a/${page}`)).withContext(page).toBe(`t/b/${page}`);
    }
  });

  it('keeps a legacy tool, which has two segments', () => {
    expect(to('/t/a/legacy/fits')).toBe('t/b/legacy/fits');
    expect(to('/t/a/legacy/vac-dedup')).toBe('t/b/legacy/vac-dedup');
  });

  it('opens the patients instead of a page that needs an id of the old tenant', () => {
    expect(to('/t/a/vaccinations/3')).toBe('t/b/patients');
    expect(to('/t/a/recommendation/17')).toBe('t/b/patients');
  });

  it("opens the tenant's dashboard from its root and from outside a tenant", () => {
    expect(to('/t/a')).toBe('t/b/dashboard');
    expect(to('/dashboard')).toBe('t/b/dashboard');
    expect(to('/account')).toBe('t/b/dashboard');
    expect(to('/admin/users')).toBe('t/b/dashboard');
    expect(to('/')).toBe('t/b/dashboard');
  });

  it('keeps the tenant list', () => {
    expect(to('/tenants')).toBe('t/b/tenants');
  });
});
