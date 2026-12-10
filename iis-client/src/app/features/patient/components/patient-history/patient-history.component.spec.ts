import {renderComponent} from '@cerbeor/sandbox-ui/testing';
import {of, throwError} from 'rxjs';
import {MessageApiService} from '../../../message/services/message-api.service';
import {PatientApiService} from '../../services/patient-api.service';
import {PatientHistoryComponent} from './patient-history.component';

const MESSAGES: Record<string, unknown[]> = {
  '6': [{messageReceivedId: 3, reportedDate: '2026-12-09T12:00:00Z', categoryRequest: 'Update'}],
  '10': [{messageReceivedId: 5, reportedDate: '2026-12-10T12:00:00Z', categoryRequest: 'Create'}],
};
const HISTORY = {
  entry: [
    {resource: {resourceType: 'Patient', meta: {versionId: '2', lastUpdated: '2026-12-10T12:00:00Z'}}, request: {method: 'PUT'}},
    {resource: {resourceType: 'Patient', meta: {versionId: '1', lastUpdated: '2026-12-09T12:00:00Z'}}, request: {method: 'POST'}},
  ],
};

describe('PatientHistoryComponent', () => {
  async function render(isGolden: boolean, patientApi: Partial<PatientApiService> = {}) {
    const getPatientMessages = jasmine.createSpy().and.callFake((id: string) => of(MESSAGES[id] ?? []));
    const getRelatedPatients = jasmine.createSpy().and.returnValue(of([{patientId: '6'}]));
    const h = await renderComponent(PatientHistoryComponent, {
      inputs: {patientId: '10', isGolden},
      providers: [
        {provide: MessageApiService, useValue: {getPatientMessages}},
        {
          provide: PatientApiService,
          useValue: {
            getRelatedPatients,
            getPatientHistory: () => of(HISTORY),
            fhirBase: () => '/iis/fhir/acme',
            ...patientApi,
          },
        },
      ],
    });
    h.detectChanges();
    return {h, getPatientMessages, getRelatedPatients};
  }

  const cells = (table: Element) =>
    [...table.querySelectorAll('tbody tr')].map((row) => [...row.querySelectorAll('td')].map((td) => td.textContent?.trim()));

  it("lists a golden record's messages with those of its records, newest first", async () => {
    const {h, getRelatedPatients} = await render(true);
    const [messages] = h.queryAll<HTMLElement>('sui-data-table');

    expect(getRelatedPatients).toHaveBeenCalledOnceWith('10', true);
    expect(cells(messages).map((row) => [row[0], row[1]!.slice(0, 10), row[2]])).toEqual([
      ['5', '12/10/2026', 'Create'],
      ['3', '12/09/2026', 'Update'],
    ]);
  });

  it("lists a reported record's own messages only", async () => {
    const {h, getPatientMessages, getRelatedPatients} = await render(false);
    const [messages] = h.queryAll<HTMLElement>('sui-data-table');

    expect(getRelatedPatients).not.toHaveBeenCalled();
    expect(getPatientMessages).toHaveBeenCalledOnceWith('10');
    expect(cells(messages).map((row) => row[0])).toEqual(['5']);
  });

  it('lists the FHIR versions with their operation, and links the FHIR history', async () => {
    const {h} = await render(true);
    const [, versions] = h.queryAll<HTMLElement>('sui-data-table');

    expect(cells(versions).map((row) => [row[0], row[2]])).toEqual([['2', 'Update'], ['1', 'Create']]);
    expect(h.query<HTMLAnchorElement>('a[target=_blank]')!.getAttribute('href')).toBe('/iis/fhir/acme/Patient/10/_history');
  });

  it('shows the messages even when the FHIR history cannot be read', async () => {
    const {h} = await render(true, {getPatientHistory: () => throwError(() => new Error('500'))});
    const [messages, versions] = h.queryAll<HTMLElement>('sui-data-table');

    expect(cells(messages).length).toBe(2);
    expect(versions.textContent).toContain('No FHIR versions found for this patient.');
  });
});
