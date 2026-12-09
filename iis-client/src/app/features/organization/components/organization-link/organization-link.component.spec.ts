import {signal} from '@angular/core';
import {provideRouter} from '@angular/router';
import {renderComponent} from '@cerbeor/sandbox-ui/testing';
import {of, throwError} from 'rxjs';
import {TenantContextService} from '../../../../core/services/tenant-context.service';
import {OrganizationApiService} from '../../services/organization-api.service';
import {OrganizationLinkComponent} from './organization-link.component';

describe('OrganizationLinkComponent', () => {
  function render(reference: string | null, api: Partial<OrganizationApiService>) {
    return renderComponent(OrganizationLinkComponent, {
      inputs: {reference},
      providers: [
        provideRouter([]),
        {provide: TenantContextService, useValue: {tenantName: signal('acme')}},
        {provide: OrganizationApiService, useValue: api},
      ],
    });
  }

  it("links to the organization's page, labelled with its name", async () => {
    const getOrganization = jasmine.createSpy().and.returnValue(of({organizationId: '7', name: 'Example School'}));
    const h = await render('Organization/7', {getOrganization});
    h.detectChanges();

    expect(getOrganization).toHaveBeenCalledOnceWith('7');
    expect(h.text('a')).toBe('Example School');
    expect(h.query<HTMLAnchorElement>('a')!.getAttribute('href')).toBe('/t/acme/organizations/7');
  });

  it('keeps the reference as label when the organization cannot be read', async () => {
    const h = await render('Organization/7', {getOrganization: () => throwError(() => new Error('404'))});
    h.detectChanges();

    expect(h.text('a')).toBe('Organization/7');
  });

  it('shows a dash without reference, and no link', async () => {
    const getOrganization = jasmine.createSpy();
    const h = await render(null, {getOrganization});

    expect(h.query('a')).toBeNull();
    expect(h.fixture.nativeElement.textContent.trim()).toBe('-');
    expect(getOrganization).not.toHaveBeenCalled();
  });
});
