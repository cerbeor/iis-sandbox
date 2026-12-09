package org.immregistries.iis.kernal.mapping.mappers.resources;

import org.hl7.fhir.instance.model.api.IAnyResource;
import org.immregistries.iis.kernal.model.IisOrganization;

/**
 * Reads a tenant's FHIR Organization into an {@link IisOrganization}, for the REST API.
 * <p>
 * Not an IisResourceMapper: MapperRegistry picks resource mappers by FHIR class, and
 * Organization is already mapped to the Tenant by {@link OrganizationMapper}. The organization
 * REST controller calls this one directly.
 *
 * @param <Organization> FHIR version specific Organization type
 */
public abstract class IisOrganizationMapper<Organization extends IAnyResource> {

	/**
	 * @param organization FHIR Organization, possibly null
	 * @return the organization, or null
	 */
	public abstract IisOrganization localObject(Organization organization);
}
