import {signal} from '@angular/core';
import {HttpTestingController} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {provideSandboxLayout} from '@cerbeor/sandbox-ui/layout';
import {provideFakeAuth, renderComponent} from '@cerbeor/sandbox-ui/testing';
import {AuthService} from '../../../core/services/auth.service';
import {TenantContextService} from '../../../core/services/tenant-context.service';
import {IisShellContext} from '../iis-shell-context';
import {MainLayoutComponent} from './main-layout.component';

async function render(tenant?: string) {
  const h = await renderComponent(MainLayoutComponent, {
    primary: 'green',
    providers: [
      provideFakeAuth(),
      provideSandboxLayout({context: IisShellContext}),
      {provide: AuthService, useValue: {isAdmin: signal(false)}},
    ],
  });
  if (tenant) {
    TestBed.inject(TenantContextService).setTenant({orgId: 1, organizationName: tenant});
  }
  const http = TestBed.inject(HttpTestingController);
  http.match('/iis/rest/tenant').forEach((request) => request.flush([]));
  http
    .expectOne('/iis/rest/flavors')
    .flush([
      {key: 'SINGLENAME', behaviorDescription: 'Patients take a single name'},
      {key: 'NOVACCINE', behaviorDescription: 'Ignores vaccinations'},
    ]);
  h.detectChanges();
  // ngModel hands the tenant switcher its value asynchronously.
  await h.fixture.whenStable();
  h.detectChanges();
  return h;
}

describe('MainLayoutComponent', () => {
  it('frames the app as IIS Sandbox with the FHIR version', async () => {
    const h = await render();

    expect(h.text('.sidebar-title')).toBe('IIS Sandbox');
    expect(h.text('.topbar-extras p-tag')).toContain('FHIR R4');
    expect(h.text('.username')).toContain('tester');
  });

  it('shows the flavors the tenant name turns on', async () => {
    const h = await render('acme SINGLENAME');

    const tags = h.queryAll<HTMLElement>('.topbar-extras p-tag').map((t) => (t.textContent ?? '').trim());
    expect(tags).toEqual(['FHIR R4', 'SINGLENAME']);
    expect(h.text('app-tenant-switcher .tenant-value')).toContain('acme SINGLENAME');
  });

  it('shows no flavors without a tenant', async () => {
    const h = await render();

    expect(h.queryAll('.topbar-extras p-tag').length).toBe(1);
  });
});
