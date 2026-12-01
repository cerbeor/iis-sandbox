import {createHttpHarness} from '@cerbeor/sandbox-ui/testing';
import {firstValueFrom} from 'rxjs';
import {TenantApiService} from './tenant-api.service';

describe('TenantApiService', () => {
  it('lists tenants', async () => {
    const h = createHttpHarness(TenantApiService);

    const result = firstValueFrom(h.service.getTenants());
    h.expectOne('GET', '/iis/rest/tenant').flush([{orgId: 1, organizationName: 'acme'}]);

    expect((await result).length).toBe(1);
    h.verify();
  });

  it('reads and creates a tenant', async () => {
    const h = createHttpHarness(TenantApiService);

    const read = firstValueFrom(h.service.getTenant(4));
    h.expectOne('GET', '/iis/rest/tenant/4').flush({orgId: 4});
    const created = firstValueFrom(h.service.createTenant({organizationName: 'beta'}));
    const post = h.expectOne('POST', '/iis/rest/tenant');
    expect(post.request.body).toEqual({organizationName: 'beta'});
    post.flush({orgId: 5, organizationName: 'beta'});

    expect((await read).orgId).toBe(4);
    expect((await created).orgId).toBe(5);
    h.verify();
  });

  it('loads the processing flavors', async () => {
    const h = createHttpHarness(TenantApiService);

    const flavors = firstValueFrom(h.service.getFlavors());
    h.expectOne('GET', '/iis/rest/flavors').flush([{key: 'SINGLENAME', behaviorDescription: 'One name'}]);

    expect((await flavors)[0].key).toBe('SINGLENAME');
    h.verify();
  });
});
