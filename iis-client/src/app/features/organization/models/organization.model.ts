import {BusinessIdentifier, ModelAddress, ModelPhone} from '../../patient/models/patient.model';

/** An Organization known to the tenant, as served by /rest/tenant/{t}/organization. */
export interface IisOrganization {
  organizationId: string;
  name: string | null;
  active: boolean | null;
  types: string[];
  businessIdentifiers: BusinessIdentifier[];
  addresses: ModelAddress[];
  phones: ModelPhone[];
  /** Reference to the parent organization, e.g. "Organization/12". */
  partOfId: string | null;
  updatedDate: string | null;
}

/** The id in an "Organization/12" reference, or null when it is no Organization reference. */
export function organizationIdOf(reference: string | null | undefined): string | null {
  const match = /^(?:.*\/)?Organization\/([^/]+)$/.exec(reference ?? '');
  return match ? match[1] : null;
}
