import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {AuthService} from '../../core/services/auth.service';
import {TenantContextService} from '../../core/services/tenant-context.service';
import {IisShellContext} from './iis-shell-context';

function setup(isAdmin = false) {
  TestBed.configureTestingModule({
    providers: [IisShellContext, {provide: AuthService, useValue: {isAdmin: signal(isAdmin)}}],
  });
  return {context: TestBed.inject(IisShellContext), tenants: TestBed.inject(TenantContextService)};
}

function links(context: IisShellContext): string[] {
  return context.navSections().flatMap((section) => section.items.map((item) => String(item.link)));
}

describe('IisShellContext', () => {
  it('offers the dashboard, tenants and account before a tenant is chosen', () => {
    const {context} = setup();

    expect(context.navSections().map((s) => s.title)).toEqual(['Overview', 'Account']);
    expect(links(context)).toEqual(['/dashboard', '/tenants', '/account']);
    expect(context.breadcrumbs()).toEqual([]);
  });

  it('links every page under the chosen tenant', () => {
    const {context, tenants} = setup();
    tenants.setTenant({orgId: 2, organizationName: 'acme'});

    expect(context.navSections().map((s) => s.title)).toEqual([
      'Overview',
      'Tenant: acme',
      'Entry Points',
      'Features',
      'Legacy Tools',
      'Account',
    ]);
    expect(links(context)).toContain('/t/acme/dashboard');
    expect(links(context)).toContain('/t/acme/patients');
    expect(links(context)).toContain('/t/acme/legacy/vac-dedup');
    expect(links(context)).toContain('/account');
  });

  it('shows the tenant as the breadcrumb', () => {
    const {context, tenants} = setup();
    tenants.setTenant({orgId: 2, organizationName: 'acme'});

    expect(context.breadcrumbs()).toEqual([
      {label: 'acme', icon: 'pi pi-building', link: '/t/acme/dashboard', current: true},
    ]);
  });

  it('adds user administration for admins only', () => {
    expect(links(setup(true).context)).toContain('/admin/users');
    TestBed.resetTestingModule();
    expect(links(setup(false).context)).not.toContain('/admin/users');
  });
});
