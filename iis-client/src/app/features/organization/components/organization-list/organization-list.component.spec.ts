import {IisOrganization} from '../../models/organization.model';
import {organizationRows} from './organization-list.component';

function organization(overrides: Partial<IisOrganization>): IisOrganization {
  return {
    organizationId: '1',
    name: null,
    active: null,
    types: [],
    businessIdentifiers: [],
    addresses: [],
    phones: [],
    partOfId: null,
    updatedDate: null,
    ...overrides,
  };
}

describe('organizationRows', () => {
  it('flattens an organization into the values the table shows and searches', () => {
    const [row] = organizationRows([organization({
      organizationId: '7',
      name: 'Example School',
      types: ['School', 'Education'],
      businessIdentifiers: [
        {system: 'EXAMPLE-SEA', value: 'EXAMPLE-SCHOOL-0456', type: ''},
        {system: 'NPI', value: '123', type: ''},
      ],
      addresses: [{addressCity: 'Springfield', addressState: 'IL'} as IisOrganization['addresses'][0]],
    })]);

    expect(row).toEqual({
      id: 0,
      organizationId: '7',
      name: 'Example School',
      identifiers: 'EXAMPLE-SCHOOL-0456, 123',
      types: 'School, Education',
      location: 'Springfield, IL',
    });
  });

  it('numbers the rows and leaves missing values empty', () => {
    const rows = organizationRows([organization({organizationId: '1'}), organization({organizationId: '2'})]);

    expect(rows.map((row) => row.id)).toEqual([0, 1]);
    expect(rows[1]).toEqual(jasmine.objectContaining({name: '', identifiers: '', types: '', location: ''}));
  });
});
