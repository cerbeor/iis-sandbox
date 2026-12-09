package org.immregistries.iis.kernal.logic.hl7v2.handling;

import org.hl7.fhir.instance.model.api.IAnyResource;
import org.hl7.fhir.instance.model.api.IIdType;
import org.immregistries.iis.kernal.logic.validation.ProcessingException;
import org.immregistries.iis.kernal.mapping.mappers.fields.BusinessIdentifierMapper;
import org.immregistries.iis.kernal.mapping.requesters.FhirSaveRequester;
import org.immregistries.iis.kernal.mapping.requesters.FhirSearchRequester;
import org.immregistries.iis.kernal.persisted.entities.Tenant;
import org.jetbrains.annotations.Nullable;
import org.springframework.beans.factory.annotation.Autowired;

public abstract class V2OrganizationService<FhirOrganization extends IAnyResource, ParsedSource> {
	public static final String ORGANIZATION_SP_NAME = org.hl7.fhir.r4.model.Organization.SP_NAME;
	public static final String ORGANIZATION_SP_IDENTIFIER = org.hl7.fhir.r4.model.Organization.SP_IDENTIFIER;

	@Autowired
	private FhirSaveRequester fhirSaveRequester;
	@Autowired
	private FhirSearchRequester fhirSearchRequester;
	@Autowired
	private BusinessIdentifierMapper businessIdentifierMapper;

	abstract @Nullable IIdType readResponsibleOrganizationIIdType(Tenant tenant, ParsedSource parsedSource, String sendingFacilityName) throws ProcessingException;

	abstract FhirOrganization processSendingOrganization(ParsedSource parsedSource);

	abstract FhirOrganization processManagingOrganization(ParsedSource parsedSource);

	/**
	 * Finds or creates the Organization of the school a roster message reports, from MSH-22 (XON).
	 * The school is identified by XON-10, with XON-6 as the identifier system, or else by the first
	 * component alone, the simplest form the roster profile proposes (OQ-2, OQ-3).
	 *
	 * @return the school Organization, or null when MSH-22 is empty
	 */
	abstract @Nullable FhirOrganization processSchoolOrganization(ParsedSource parsedSource);
}
