import {HttpTestingController} from '@angular/common/http/testing';
import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {renderComponent} from '@cerbeor/sandbox-ui/testing';
import {TenantContextService} from '../../../../core/services/tenant-context.service';
import {FhirRestTestClientComponent} from './fhir-rest-test-client.component';

describe('FhirRestTestClientComponent', () => {
  async function render(tenantName: string | null) {
    const h = await renderComponent(FhirRestTestClientComponent, {
      providers: [{provide: TenantContextService, useValue: {tenantName: signal(tenantName)}}],
    });
    return {...h, http: TestBed.inject(HttpTestingController)};
  }

  it("points the client at the current tenant's FHIR server", async () => {
    const h = await render('acme');

    h.http.expectOne('/iis/fhir/acme/metadata').flush('{}');
    expect(h.query('sui-fhir-rest-client')).not.toBeNull();
    h.http.verify();
  });

  it('waits for a tenant', async () => {
    const h = await render(null);

    expect(h.query('sui-fhir-rest-client')).toBeNull();
    h.http.verify();
  });
});
