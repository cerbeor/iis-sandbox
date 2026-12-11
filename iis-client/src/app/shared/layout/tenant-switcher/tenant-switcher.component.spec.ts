import {TestBed} from '@angular/core/testing';
import {provideRouter, Router} from '@angular/router';
import {renderComponent} from '@cerbeor/sandbox-ui/testing';
import {of} from 'rxjs';
import {TenantContextService} from '../../../core/services/tenant-context.service';
import {TenantApiService} from '../../../features/tenant/services/tenant-api.service';
import {TenantSwitcherComponent} from './tenant-switcher.component';

describe('TenantSwitcherComponent', () => {
  async function render(tenant: string | null, url = '/t/acme/patients/17') {
    const getTenants = jasmine.createSpy('getTenants').and.returnValue(of([
      {orgId: 2, organizationName: 'zeta'},
      {orgId: 1, organizationName: 'acme'},
    ]));
    const h = await renderComponent(TenantSwitcherComponent, {
      providers: [
        provideRouter([]),
        {provide: TenantApiService, useValue: {getTenants, getFlavors: () => of([])}},
      ],
    });
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    spyOnProperty(router, 'url').and.returnValue(url);
    if (tenant) {
      TestBed.inject(TenantContextService).setTenant({orgId: -1, organizationName: tenant});
    }
    // ngModel hands the select its value asynchronously.
    h.detectChanges();
    await h.fixture.whenStable();
    h.detectChanges();
    const switcher = h.component as unknown as {
      options(): {label: string; value: string}[];
      select(name: string | null): void;
      onCreated(name: string): void;
    };
    return {h, switcher, router, getTenants};
  }

  it("shows the current tenant, among the user's tenants by name", async () => {
    const {h, switcher} = await render('acme');

    expect(h.text('.tenant-value')).toContain('acme');
    expect(switcher.options().map((o) => o.value)).toEqual(['acme', 'zeta']);
    expect(h.query('a[aria-label="Open the tenant"]')).not.toBeNull();
  });

  it('offers the current tenant before the list knows it', async () => {
    const {switcher} = await render('fresh');

    expect(switcher.options().map((o) => o.value)).toEqual(['acme', 'fresh', 'zeta']);
  });

  it('asks for a tenant when there is none, without an open button', async () => {
    const {h} = await render(null, '/dashboard');

    expect(h.text('.p-select')).toContain('Select a tenant');
    expect(h.query('a[aria-label="Open the tenant"]')).toBeNull();
  });

  it('switches tenant on the same page', async () => {
    const {switcher, router} = await render('acme');

    switcher.select('acme');
    switcher.select('zeta');

    expect(router.navigate).toHaveBeenCalledOnceWith(['/t', 'zeta', 'patients']);
  });

  it('opens a tenant just created, and lists it', async () => {
    const {switcher, router, getTenants} = await render('acme');
    getTenants.calls.reset();

    switcher.onCreated('newbie');

    expect(getTenants).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/t', 'newbie', 'dashboard']);
  });
});
