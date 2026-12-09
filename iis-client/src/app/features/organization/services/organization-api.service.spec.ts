import {signal} from '@angular/core';
import {createHttpHarness} from '@cerbeor/sandbox-ui/testing';
import {firstValueFrom} from 'rxjs';
import {TenantContextService} from '../../../core/services/tenant-context.service';
import {OrganizationApiService} from './organization-api.service';

describe('OrganizationApiService', () => {
  function harness() {
    return createHttpHarness(OrganizationApiService, [
      {provide: TenantContextService, useValue: {tenantName: signal('acme')}},
    ]);
  }

  it("lists and reads the tenant's organizations", async () => {
    const h = harness();

    const list = firstValueFrom(h.service.getOrganizations());
    h.expectOne('GET', '/iis/rest/tenant/acme/organization').flush([{organizationId: '7'}]);
    const one = firstValueFrom(h.service.getOrganization('7'));
    h.expectOne('GET', '/iis/rest/tenant/acme/organization/7').flush({organizationId: '7', name: 'School'});

    expect((await list).length).toBe(1);
    expect((await one).name).toBe('School');
    h.verify();
  });

  it("reads an organization's patients and students", async () => {
    const h = harness();

    const managed = firstValueFrom(h.service.getManagedPatients('7'));
    h.expectOne('GET', '/iis/rest/tenant/acme/organization/7/managed-patients').flush([{patientId: '1'}]);
    const students = firstValueFrom(h.service.getStudents('7'));
    h.expectOne('GET', '/iis/rest/tenant/acme/organization/7/students').flush([]);

    expect((await managed)[0].patientId).toBe('1');
    expect((await students).length).toBe(0);
    h.verify();
  });

  it('reads the FHIR resource and its history', async () => {
    const h = harness();

    const resource = firstValueFrom(h.service.getOrganizationFhir('7'));
    h.expectOne('GET', '/iis/rest/tenant/acme/organization/7/fhir-resource').flush({resourceType: 'Organization'});
    const history = firstValueFrom(h.service.getOrganizationHistory('7'));
    h.expectOne('GET', '/iis/fhir/acme/Organization/7/_history?_format=json').flush({resourceType: 'Bundle'});

    expect(await resource).toEqual({resourceType: 'Organization'});
    expect(await history).toEqual({resourceType: 'Bundle'});
    h.verify();
  });
});
