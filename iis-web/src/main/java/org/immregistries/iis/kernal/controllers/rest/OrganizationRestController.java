package org.immregistries.iis.kernal.controllers.rest;

import ca.uhn.fhir.jpa.searchparam.SearchParameterMap;
import ca.uhn.fhir.rest.client.api.IGenericClient;
import ca.uhn.fhir.rest.param.ReferenceParam;
import ca.uhn.fhir.rest.param.UriParam;
import ca.uhn.fhir.rest.server.exceptions.ResourceGoneException;
import ca.uhn.fhir.rest.server.exceptions.ResourceNotFoundException;
import jakarta.servlet.http.HttpServletRequest;
import org.hl7.fhir.instance.model.api.IAnyResource;
import org.immregistries.iis.kernal.IisRequestAttribute;
import org.immregistries.iis.kernal.controllers.IisPathVariable;
import org.immregistries.iis.kernal.controllers.IisRestPath;
import org.immregistries.iis.kernal.mapping.IisFhirClientFactory;
import org.immregistries.iis.kernal.mapping.mappers.resources.IisOrganizationMapper;
import org.immregistries.iis.kernal.mapping.mappers.resources.OrganizationMapper;
import org.immregistries.iis.kernal.mapping.mappers.resources.PatientMapper;
import org.immregistries.iis.kernal.mapping.requesters.FhirSearchRequester;
import org.immregistries.iis.kernal.mapping.requesters.IFhirReadRequester;
import org.immregistries.iis.kernal.model.IisOrganization;
import org.immregistries.iis.kernal.model.IisStudent;
import org.immregistries.iis.kernal.model.PatientReported;
import org.immregistries.iis.kernal.persisted.entities.Tenant;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

/**
 * The Organizations known to a tenant (senders, managing organizations, facilities, schools), and
 * the patients tied to each: those it manages, and the students of a school.
 */
@RestController
@RequestMapping(IisRestPath.REST_TENANT_PATH + IisRestPath.BasePath.ORGANIZATION_PATH)
public class OrganizationRestController extends BaseTenantTiedRest {

	@Autowired
	private IFhirReadRequester fhirReadRequester;
	@Autowired
	private FhirSearchRequester fhirSearchRequester;
	@Autowired
	private IisFhirClientFactory iisFhirClientFactory;
	@SuppressWarnings("rawtypes")
	@Autowired
	private IisOrganizationMapper organizationMapper;

	@GetMapping("")
	@SuppressWarnings("unchecked")
	public List<IisOrganization> getOrganizations(
		@RequestAttribute(IisRequestAttribute.TENANT_REQUEST_ATTRIBUTE) Tenant tenant) {
		return fhirSearchRequester.searchOrganizationList(new SearchParameterMap()).stream()
			.map(resource -> organizationMapper.localObject((IAnyResource) resource))
			.filter(Objects::nonNull)
			.map(IisOrganization.class::cast)
			.sorted(Comparator.comparing(IisOrganization::getName, Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)))
			.collect(Collectors.toList());
	}

	@GetMapping(IisPathVariable.PlaceHolder.ORGANIZATION_ID_PLACEHOLDER)
	@SuppressWarnings("unchecked")
	public IisOrganization getOrganization(
		@PathVariable(IisPathVariable.Key.ORGANIZATION_ID) String organizationId,
		@RequestAttribute(IisRequestAttribute.TENANT_REQUEST_ATTRIBUTE) Tenant tenant) {
		return (IisOrganization) organizationMapper.localObject(readOrganization(organizationId));
	}

	@GetMapping(IisPathVariable.PlaceHolder.ORGANIZATION_ID_PLACEHOLDER + IisRestPath.BasePath.FHIR_RESOURCE_PATH)
	public IAnyResource getOrganizationFhir(
		@PathVariable(IisPathVariable.Key.ORGANIZATION_ID) String organizationId,
		@RequestAttribute(IisRequestAttribute.TENANT_REQUEST_ATTRIBUTE) Tenant tenant,
		HttpServletRequest req) {
		IGenericClient fhirClient = iisFhirClientFactory.newGenericClient(tenant, req);
		return (IAnyResource) fhirClient.read().resource(OrganizationMapper.ORGANIZATION_FHIR_TYPE_NAME).withId(organizationId).execute();
	}

	/**
	 * @return the reported patients whose managingOrganization is the organization
	 */
	@GetMapping(IisPathVariable.PlaceHolder.ORGANIZATION_ID_PLACEHOLDER + IisRestPath.BasePath.MANAGED_PATIENTS_PATH)
	public List<PatientReported> getManagedPatients(
		@PathVariable(IisPathVariable.Key.ORGANIZATION_ID) String organizationId,
		@RequestAttribute(IisRequestAttribute.TENANT_REQUEST_ATTRIBUTE) Tenant tenant) {
		return fhirSearchRequester.searchPatientReportedList(
			new SearchParameterMap("organization", new ReferenceParam(organizationReference(organizationId))));
	}

	/**
	 * The reported students whose school is the organization. The school is inside the
	 * studentSchoolInfo extension, which no search parameter indexes: the students are searched by
	 * profile, then filtered on their school.
	 */
	@GetMapping(IisPathVariable.PlaceHolder.ORGANIZATION_ID_PLACEHOLDER + IisRestPath.BasePath.STUDENTS_PATH)
	public List<PatientReported> getStudents(
		@PathVariable(IisPathVariable.Key.ORGANIZATION_ID) String organizationId,
		@RequestAttribute(IisRequestAttribute.TENANT_REQUEST_ATTRIBUTE) Tenant tenant) {
		String school = organizationReference(organizationId);
		return fhirSearchRequester.searchPatientReportedList(
				new SearchParameterMap("_profile", new UriParam(PatientMapper.STUDENT_PROFILE))).stream()
			.filter(patient -> patient instanceof IisStudent)
			.filter(patient -> {
				IisStudent student = (IisStudent) patient;
				return student.getSchoolInfo() != null && school.equals(student.getSchoolInfo().getSchoolOrganizationId());
			})
			.collect(Collectors.toList());
	}

	private IAnyResource readOrganization(String organizationId) {
		try {
			return (IAnyResource) fhirReadRequester.read(OrganizationMapper.ORGANIZATION_FHIR_TYPE_NAME, organizationId);
		} catch (ResourceNotFoundException | ResourceGoneException e) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Organization not found: " + organizationId);
		}
	}

	private static String organizationReference(String organizationId) {
		return OrganizationMapper.ORGANIZATION_FHIR_TYPE_NAME + "/" + organizationId;
	}
}
