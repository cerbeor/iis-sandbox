import {fhirVersionRows} from './fhir-history.model';

describe('fhirVersionRows', () => {
  it('lists each version with its operation, keeping the resource', () => {
    const v2 = {resourceType: 'Patient', meta: {versionId: '2', lastUpdated: '2026-12-10T09:48:07Z', source: '#abc'}};
    const v1 = {resourceType: 'Patient', meta: {versionId: '1', lastUpdated: '2026-12-09T08:00:00Z'}};

    const rows = fhirVersionRows({entry: [{resource: v2, request: {method: 'PUT'}}, {resource: v1, request: {method: 'POST'}}]});

    expect(rows).toEqual([
      {id: 0, versionId: '2', lastUpdated: '2026-12-10T09:48:07Z', operation: 'Update', source: '#abc', resource: v2},
      {id: 1, versionId: '1', lastUpdated: '2026-12-09T08:00:00Z', operation: 'Create', source: '', resource: v1},
    ]);
  });

  it('copes with an empty bundle and a deleted version', () => {
    expect(fhirVersionRows(null)).toEqual([]);
    expect(fhirVersionRows({})).toEqual([]);
    expect(fhirVersionRows({entry: [{request: {method: 'DELETE'}}]})[0])
      .toEqual(jasmine.objectContaining({operation: 'Delete', versionId: '', resource: null}));
  });
});
