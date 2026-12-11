import {signal} from '@angular/core';
import {provideRouter} from '@angular/router';
import {renderComponent} from '@cerbeor/sandbox-ui/testing';
import {of} from 'rxjs';
import {TenantContextService} from '../../../../core/services/tenant-context.service';
import {OrganizationApiService} from '../../../organization/services/organization-api.service';
import {IisPatient} from '../../models/patient.model';
import {ObservationReported} from '../../models/observation.model';
import {PatientStudentComponent} from './patient-student.component';

const NAMES: Record<string, string> = {'4': 'EXAMPLE-LEA-0123', '5': 'EXAMPLE-SCHOOL-0456'};
const STUDENT = {
  patientId: '6',
  managingOrganizationId: 'Organization/4',
  businessIdentifiers: [
    {system: 'EXAMPLE-SIS', value: 'SIS-000001', type: 'MR'},
    {system: 'EXAMPLE-SEA', value: '900000001', type: 'PI'},
  ],
  schoolInfo: {schoolOrganizationId: 'Organization/5', schoolYear: '2026-2027', enrollmentStart: null, enrollmentEnd: null},
} as unknown as IisPatient;
const grade = (code: string, label: string, asOf: string) => ({
  identifierCode: '64990-5', valueCode: code, valueLabel: label, observationDate: asOf, reportedDate: asOf,
} as ObservationReported);

describe('PatientStudentComponent', () => {
  async function render(inputs: Record<string, unknown>) {
    const h = await renderComponent(PatientStudentComponent, {
      inputs,
      providers: [
        provideRouter([]),
        {provide: TenantContextService, useValue: {tenantName: signal('acme')}},
        {provide: OrganizationApiService, useValue: {getOrganization: (id: string) => of({organizationId: id, name: NAMES[id]})}},
      ],
    });
    h.detectChanges();
    return h;
  }

  const value = (h: Awaited<ReturnType<typeof render>>, label: string) =>
    h.queryAll<HTMLElement>('.info-item').find((item) => item.querySelector('.label')?.textContent?.trim() === label)
      ?.querySelector('.value')?.textContent?.trim();

  it('shows the school, its year and who reported it', async () => {
    const h = await render({patient: STUDENT, isGolden: false});

    expect(value(h, 'School')).toBe('EXAMPLE-SCHOOL-0456');
    expect(value(h, 'School Year')).toBe('2026-2027');
    expect(value(h, 'Reported By')).toBe('EXAMPLE-LEA-0123');
  });

  it('shows the student id, not the other identifiers', async () => {
    const h = await render({patient: STUDENT, isGolden: false});

    expect(value(h, 'Student ID')).toBe('900000001');
    expect(value(h, 'Assigned By')).toBe('EXAMPLE-SEA');
    expect(h.queryAll('.info-item .mono').length).toBe(1);
  });

  it('shows the latest grade as of its date, then the history', async () => {
    const h = await render({
      patient: STUDENT,
      isGolden: false,
      observations: [grade('2', 'Second grade', '2025-10-20T12:00:00Z'), grade('3', 'Third grade', '2026-10-26T12:00:00Z')],
    });

    expect(h.text('.grade-label')).toBe('Third grade');
    expect(h.text('.current-grade')).toContain('as of October 26, 2026');
    expect(h.queryAll<HTMLElement>('sui-data-table tbody tr').map((r) => r.querySelector('td')?.textContent?.trim()))
      .toEqual(['Third grade', 'Second grade']);
  });

  it("shows a golden record's school from its records, and says what is missing", async () => {
    const golden = {...STUDENT, schoolInfo: null, businessIdentifiers: []} as unknown as IisPatient;
    const h = await render({patient: golden, records: [STUDENT], isGolden: true});

    expect(value(h, 'School')).toBe('EXAMPLE-SCHOOL-0456');
    expect(h.text('p-fieldset:nth-of-type(2)')).toContain('No grade reported.');
    expect(h.text('p-fieldset:nth-of-type(3)')).toContain('No student id');
  });
});
