import {organizationIdOf} from './organization.model';

describe('organizationIdOf', () => {
  it('takes the id of an Organization reference, relative or absolute', () => {
    expect(organizationIdOf('Organization/12')).toBe('12');
    expect(organizationIdOf('http://localhost/iis/fhir/acme/Organization/12')).toBe('12');
  });

  it('rejects anything else', () => {
    expect(organizationIdOf(null)).toBeNull();
    expect(organizationIdOf('')).toBeNull();
    expect(organizationIdOf('Patient/12')).toBeNull();
    expect(organizationIdOf('Organization/12/_history/2')).toBeNull();
  });
});
