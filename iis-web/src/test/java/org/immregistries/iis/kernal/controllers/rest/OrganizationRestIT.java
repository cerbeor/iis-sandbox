package org.immregistries.iis.kernal.controllers.rest;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.immregistries.iis.kernal.Application;
import org.immregistries.iis.kernal.TestPorts;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.junit.jupiter.SpringExtension;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * The organization REST API, on a tenant with the SCHOOL flavor fed one roster message: the sender
 * (MSH-4) manages the patient, who is a student of the school (MSH-22).
 */
@ExtendWith(SpringExtension.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT, classes = {Application.class}, properties =
	{
		"spring.datasource.url=jdbc:h2:mem:db-organization-rest",
		"spring.batch.job.enabled=false",
		"hapi.fhir.fhir_version=r4",
		"hapi.fhir.cr_enabled=false",
		"hapi.fhir.mdm_enabled=true",
		"springdoc.swagger-ui.enabled=false",
		"hapi.fhir.partitioning.request_tenant_partitioning_mode=true",
		"IIS_MYSQL_URL=jdbc:h2:mem:usersTenantsOrganizationRest",
		"ENV_IIS_JWT_SECRET=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
		"jpa.properties.hibernate.dialect=ca.uhn.fhir.jpa.model.dialect.HapiFhirH2Dialect",
		"hibernate.dialect=ca.uhn.fhir.jpa.model.dialect.HapiFhirH2Dialect",
		"server.servlet.context-path=/iis",

		"iis.deployment.admin.user=bootstrapadmin",
		"iis.deployment.admin.password=Sup3rSecretAdmin",
		"iis.deployment.admin.create-if-not-exists=true",
	})
class OrganizationRestIT {

	private static final String TENANT = "organizations_SCHOOL";
	private static final String ROSTER_ONLY_VXU = String.join("\r",
		"MSH|^~\\&|EXAMPLE-SIS|EXAMPLE-LEA-0123|EXAMPLE-IIS|EXAMPLE-IIS|20261026100000-0500||VXU^V04^VXU_V04|ROSTER-000002|P|2.5.1|||ER|AL|||||Z22^CDCPHINVS|EXAMPLE-SCHOOL-0456|EXAMPLE-IIS",
		"PID|1||SIS-000001^^^EXAMPLE-SIS^MR~900000001^^^EXAMPLE-SEA^PI||Sample^Jordan^Lee^^^^L|Example^^^^^^M|20180415|F",
		"ORC|RE||9999^EXAMPLE-SIS",
		"RXA|0|1|20261026||998^No vaccine administered^CVX|999||||||||||||||NA|A") + "\r";

	/** The patient search reads MDM links back through the sandbox's own FHIR client: a port known before start. */
	private static final int PORT = TestPorts.freeLoopbackPort();

	@DynamicPropertySource
	static void serverPort(DynamicPropertyRegistry registry) {
		registry.add("server.port", () -> PORT);
		registry.add("iis.deployment.url.host", () -> TestPorts.HOST + ":" + PORT);
	}

	private static boolean rosterSubmitted;

	private final TestRestTemplate restTemplate = new TestRestTemplate();
	private final ObjectMapper objectMapper = new ObjectMapper();

	@BeforeEach
	void submitTheRosterOnce() {
		if (rosterSubmitted) {
			return;
		}
		String session = login();
		assertEquals(HttpStatus.OK, get("/rest/tenant/" + TENANT + "/message", session).getStatusCode());
		HttpHeaders headers = new HttpHeaders();
		headers.setContentType(MediaType.TEXT_PLAIN);
		headers.add(HttpHeaders.COOKIE, session);
		ResponseEntity<String> ack = restTemplate.exchange(url("/rest/tenant/" + TENANT + "/pop"), HttpMethod.POST,
			new HttpEntity<>(ROSTER_ONLY_VXU, headers), String.class);
		assertTrue(ack.getBody().contains("Patient record saved"), ack.getBody());
		rosterSubmitted = true;
	}

	@Test
	void theListHoldsTheSenderAndTheSchool() throws Exception {
		JsonNode organizations = getJson("/organization");

		assertNotNull(organization(organizations, "EXAMPLE-LEA-0123"), organizations.toString());
		JsonNode school = organization(organizations, "EXAMPLE-SCHOOL-0456");
		assertNotNull(school, organizations.toString());
		assertEquals("EXAMPLE-SCHOOL-0456", school.path("businessIdentifiers").path(0).path("value").asText(), school.toString());
	}

	@Test
	void anOrganizationIsReadById() throws Exception {
		String schoolId = organizationId("EXAMPLE-SCHOOL-0456");

		JsonNode school = getJson("/organization/" + schoolId);

		assertEquals(schoolId, school.path("organizationId").asText());
		assertEquals("EXAMPLE-SCHOOL-0456", school.path("name").asText());
		JsonNode fhir = getJson("/organization/" + schoolId + "/fhir-resource");
		assertEquals("Organization", fhir.path("resourceType").asText(), fhir.toString());
	}

	@Test
	void theSchoolListsItsStudentAndTheSenderItsManagedPatient() throws Exception {
		JsonNode students = getJson("/organization/" + organizationId("EXAMPLE-SCHOOL-0456") + "/students");
		assertEquals(1, students.size(), students.toString());
		assertEquals("Sample", students.path(0).path("patientNames").path(0).path("nameLast").asText(), students.toString());

		JsonNode managed = getJson("/organization/" + organizationId("EXAMPLE-LEA-0123") + "/managed-patients");
		assertEquals(1, managed.size(), managed.toString());
		assertEquals(students.path(0).path("patientId").asText(), managed.path(0).path("patientId").asText());

		// the sender is no school, and the school manages no one
		assertEquals(0, getJson("/organization/" + organizationId("EXAMPLE-LEA-0123") + "/students").size());
		assertEquals(0, getJson("/organization/" + organizationId("EXAMPLE-SCHOOL-0456") + "/managed-patients").size());
	}

	@Test
	void anUnknownOrganizationIsNotFound() {
		ResponseEntity<String> response = get("/rest/tenant/" + TENANT + "/organization/999999", login());
		assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode(), response.getBody());
	}

	private static JsonNode organization(JsonNode organizations, String name) {
		for (JsonNode organization : organizations) {
			if (name.equals(organization.path("name").asText())) {
				return organization;
			}
		}
		return null;
	}

	private String organizationId(String name) throws Exception {
		JsonNode organization = organization(getJson("/organization"), name);
		assertNotNull(organization, name);
		return organization.path("organizationId").asText();
	}

	/** GETs a path under the tenant's REST API and parses the JSON answer. */
	private JsonNode getJson(String tenantPath) throws Exception {
		ResponseEntity<String> response = get("/rest/tenant/" + TENANT + tenantPath, login());
		assertEquals(HttpStatus.OK, response.getStatusCode(), response.getBody());
		return objectMapper.readTree(response.getBody());
	}

	private String url(String path) {
		return "http://" + TestPorts.HOST + ":" + PORT + "/iis" + path;
	}

	/** @return the JSESSIONID cookie of the admin's login. */
	private String login() {
		HttpHeaders headers = new HttpHeaders();
		headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
		headers.add("X-Requested-With", "XMLHttpRequest");
		MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
		form.add("USERID", "bootstrapadmin");
		form.add("PASSWORD", "Sup3rSecretAdmin");
		ResponseEntity<String> response =
			restTemplate.exchange(url("/login"), HttpMethod.POST, new HttpEntity<>(form, headers), String.class);
		assertTrue(response.getStatusCode().is2xxSuccessful(), "login failed: " + response.getStatusCode());
		List<String> cookies = response.getHeaders().get(HttpHeaders.SET_COOKIE);
		assertNotNull(cookies);
		return cookies.stream()
			.filter(cookie -> cookie.startsWith("JSESSIONID="))
			.map(cookie -> cookie.split(";", 2)[0])
			.findFirst()
			.orElseThrow();
	}

	private ResponseEntity<String> get(String path, String sessionCookie) {
		HttpHeaders headers = new HttpHeaders();
		headers.add(HttpHeaders.COOKIE, sessionCookie);
		headers.setAccept(List.of(MediaType.APPLICATION_JSON, MediaType.ALL));
		return restTemplate.exchange(url(path), HttpMethod.GET, new HttpEntity<>(headers), String.class);
	}
}
