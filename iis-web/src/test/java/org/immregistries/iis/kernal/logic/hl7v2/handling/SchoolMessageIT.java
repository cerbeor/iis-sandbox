package org.immregistries.iis.kernal.logic.hl7v2.handling;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.immregistries.iis.kernal.Application;
import org.immregistries.iis.kernal.mapping.mappers.fields.StudentSchoolInfoMapper;
import org.immregistries.iis.kernal.mapping.mappers.resources.PatientMapper;
import org.immregistries.iis.kernal.mapping.requesters.FhirSaveRequester;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.*;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.junit.jupiter.SpringExtension;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.ServerSocket;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/**
 * School roster messages end to end, through the pop endpoint. A tenant with the SCHOOL flavor
 * (in its name: district_SCHOOL) has its VXUs processed by SchoolMessageHandler: the patient is
 * stored as a student, marked with the student profile, with the school from MSH-22 as a reference
 * to its Organization; the grade OBX is stored as an Observation. Other tenants keep the classic
 * handler.
 */
@ExtendWith(SpringExtension.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT, classes = {Application.class}, properties =
	{
		"spring.datasource.url=jdbc:h2:mem:db-student-vxu",
		"spring.batch.job.enabled=false",
		"hapi.fhir.fhir_version=r4",
		"hapi.fhir.cr_enabled=false",
		"hapi.fhir.mdm_enabled=true",
		"springdoc.swagger-ui.enabled=false",
		"hapi.fhir.partitioning.request_tenant_partitioning_mode=true",
		"IIS_MYSQL_URL=jdbc:h2:mem:usersTenantsStudentVxu",
		"ENV_IIS_JWT_SECRET=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
		"jpa.properties.hibernate.dialect=ca.uhn.fhir.jpa.model.dialect.HapiFhirH2Dialect",
		"hibernate.dialect=ca.uhn.fhir.jpa.model.dialect.HapiFhirH2Dialect",
		"server.servlet.context-path=/iis",

		"iis.deployment.admin.user=bootstrapadmin",
		"iis.deployment.admin.password=Sup3rSecretAdmin",
		"iis.deployment.admin.create-if-not-exists=true",
	})
class SchoolMessageIT {

	/**
	 * The roster-only example of the roster profile (school in MSH-22, education-assigned student
	 * identifier in PID-3, CVX 998 order group), with a third grade observation in its group.
	 */
	private static final String ROSTER_ONLY_VXU = String.join("\r",
		"MSH|^~\\&|EXAMPLE-SIS|EXAMPLE-LEA-0123|EXAMPLE-IIS|EXAMPLE-IIS|20261026100000-0500||VXU^V04^VXU_V04|ROSTER-000002|P|2.5.1|||ER|AL|||||Z22^CDCPHINVS|EXAMPLE-SCHOOL-0456|EXAMPLE-IIS",
		"PID|1||SIS-000001^^^EXAMPLE-SIS^MR~900000001^^^EXAMPLE-SEA^PI||Sample^Jordan^Lee^^^^L|Example^^^^^^M|20180415|F",
		"ORC|RE||9999^EXAMPLE-SIS",
		"RXA|0|1|20261026||998^No vaccine administered^CVX|999||||||||||||||NA|A",
		"OBX|1|CE|64990-5^Grade in school, if applicable^LN|1|3^Third grade^L||||||F|||20261026") + "\r";

	private static final String SCHOOL_TENANT = "district_SCHOOL";

	private final TestRestTemplate restTemplate = new TestRestTemplate();
	private final ObjectMapper objectMapper = new ObjectMapper();

	/**
	 * Saving a patient reads its MDM links back through the sandbox's own FHIR client, which calls
	 * iis.deployment.url.host: the server needs a port known before it starts.
	 */
	private static final int PORT = freePort();

	@DynamicPropertySource
	static void serverPort(DynamicPropertyRegistry registry) {
		registry.add("server.port", () -> PORT);
		registry.add("iis.deployment.url.host", () -> "localhost:" + PORT);
	}

	private static int freePort() {
		try (ServerSocket socket = new ServerSocket(0)) {
			return socket.getLocalPort();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	@SpyBean
	private SchoolMessageHandler schoolHandler;

	@LocalServerPort
	private int port;

	@Test
	void aPlainTenantKeepsTheClassicHandler() throws Exception {
		String session = login();
		submit("plain-vxu-tenant", get("/rest/tenant/plain-vxu-tenant/pop/sample", session).getBody());
		JsonNode patient = readSourcePatient("plain-vxu-tenant");

		assertFalse(patient.path("meta").path("profile").toString().contains(PatientMapper.STUDENT_PROFILE),
			patient.toString());
		assertNull(extension(patient, StudentSchoolInfoMapper.STUDENT_SCHOOL_INFO_EXTENSION), patient.toString());
		JsonNode reported = readPatientReported("plain-vxu-tenant", patient.path("id").asText());
		assertFalse(reported.has("schoolInfo"), reported.toString());
		verify(schoolHandler, never()).process(any(), any(), any());
	}

	@Test
	void aRosterMessageToASchoolTenantStoresAStudentOfItsSchool() throws Exception {
		submit(SCHOOL_TENANT, ROSTER_ONLY_VXU);
		JsonNode patient = readSourcePatient(SCHOOL_TENANT);

		assertTrue(patient.path("meta").path("profile").toString().contains("\"" + PatientMapper.STUDENT_PROFILE + "\""),
			patient.toString());
		String school = schoolReference(patient);
		assertTrue(school.startsWith("Organization/"), patient.toString());
		JsonNode organization = readFhir(SCHOOL_TENANT, school);
		assertEquals("EXAMPLE-SCHOOL-0456", organization.path("identifier").path(0).path("value").asText(),
			organization.toString());
		// the education-assigned student identifier is kept like any PID-3 identifier
		assertTrue(patient.path("identifier").toString().contains("\"value\":\"900000001\""), patient.toString());

		String patientId = patient.path("id").asText();
		assertEquals(school, readPatientReported(SCHOOL_TENANT, patientId).path("schoolInfo").path("schoolOrganizationId").asText());
		// the read the patient pages use, without asNonGolden
		assertEquals(school, readPatient(SCHOOL_TENANT, patientId).path("schoolInfo").path("schoolOrganizationId").asText());
		verify(schoolHandler).process(any(), any(), any());
	}

	@Test
	void theGradeIsStoredAsACodedObservationOfTheStudent() throws Exception {
		String tenant = "grades_SCHOOL";
		submit(tenant, ROSTER_ONLY_VXU);
		JsonNode patient = readSourcePatient(tenant);

		ResponseEntity<String> search = get("/fhir/" + tenant + "/Observation?code=64990-5&_format=json", login());
		assertEquals(HttpStatus.OK, search.getStatusCode(), search.getBody());
		JsonNode entries = objectMapper.readTree(search.getBody()).path("entry");
		assertEquals(1, entries.size(), search.getBody());
		JsonNode grade = entries.get(0).path("resource");
		String stored = grade.toString();
		assertTrue(grade.path("subject").path("reference").asText().endsWith(patient.path("id").asText()), stored);
		assertTrue(stored.contains("\"code\":\"3\"") && stored.contains("Third grade"), stored);
		assertTrue(stored.contains("2026-10-26"), "as-of date from OBX-14: " + stored);
	}

	@Test
	void aNewGradeUpdatesTheGradeObservationAndLeavesTheOthers() throws Exception {
		String tenant = "promotions_SCHOOL";
		String withImmunity = ROSTER_ONLY_VXU
			+ "OBX|2|CE|59784-9^Disease with presumptive evidence of immunity^LN|2|38907003^Varicella infection^SCT||||||F|||20261026\r";
		submit(tenant, withImmunity);
		submit(tenant, ROSTER_ONLY_VXU.replace("ROSTER-000002", "ROSTER-000003")
			.replace("3^Third grade^L", "4^Fourth grade^L").replace("|20261026\r", "|20270901\r"));

		ResponseEntity<String> search = get("/fhir/" + tenant + "/Observation?_format=json", login());
		assertEquals(HttpStatus.OK, search.getStatusCode(), search.getBody());
		JsonNode entries = objectMapper.readTree(search.getBody()).path("entry");
		assertEquals(2, entries.size(), search.getBody());
		String grade = null;
		String immunity = null;
		for (JsonNode entry : entries) {
			String observation = entry.path("resource").toString();
			if (observation.contains("64990-5")) {
				grade = observation;
			} else if (observation.contains("59784-9")) {
				immunity = observation;
			}
		}
		assertNotNull(grade, search.getBody());
		assertTrue(grade.contains("Fourth grade") && !grade.contains("Third grade"), grade);
		assertNotNull(immunity, search.getBody());
		assertTrue(immunity.contains("38907003"), immunity);
	}

	@Test
	@Disabled("MDM creates no golden record under this test setup (its subscriptions never match the"
		+ " tenant's Patient), though it does on a running sandbox. PatientMapperStudentTest covers"
		+ " mapping a golden student Patient.")
	void theGoldenRecordOfAStudentIsAStudentOfTheSameSchool() throws Exception {
		String tenant = "golden_SCHOOL";
		submit(tenant, ROSTER_ONLY_VXU);
		String school = schoolReference(readSourcePatient(tenant));
		JsonNode golden = awaitGoldenPatient(tenant);

		assertTrue(golden.path("meta").path("profile").toString().contains("\"" + PatientMapper.STUDENT_PROFILE + "\""),
			golden.toString());
		assertEquals(school, readPatient(tenant, golden.path("id").asText()).path("schoolInfo").path("schoolOrganizationId").asText());
	}

	private static JsonNode extension(JsonNode resource, String url) {
		for (JsonNode extension : resource.path("extension")) {
			if (url.equals(extension.path("url").asText())) {
				return extension;
			}
		}
		return null;
	}

	/** The school the studentSchoolInfo extension of a Patient references. */
	private static String schoolReference(JsonNode patient) {
		JsonNode schoolInfo = extension(patient, StudentSchoolInfoMapper.STUDENT_SCHOOL_INFO_EXTENSION);
		assertNotNull(schoolInfo, patient.toString());
		JsonNode school = extension(schoolInfo, StudentSchoolInfoMapper.SCHOOL_EXTENSION);
		assertNotNull(school, schoolInfo.toString());
		return school.path("valueReference").path("reference").asText();
	}

	/** Submits a message through the pop endpoint, to a tenant it creates if needed, and checks the patient was saved. */
	private void submit(String tenant, String message) {
		String session = login();
		assertEquals(HttpStatus.OK, get("/rest/tenant/" + tenant + "/message", session).getStatusCode());

		HttpHeaders headers = new HttpHeaders();
		headers.setContentType(MediaType.TEXT_PLAIN);
		headers.add(HttpHeaders.COOKIE, session);
		ResponseEntity<String> ack = restTemplate.exchange(url("/rest/tenant/" + tenant + "/pop"), HttpMethod.POST,
			new HttpEntity<>(message, headers), String.class);
		assertEquals(HttpStatus.OK, ack.getStatusCode());
		// the ACK is AE with the validator's findings, but the patient is saved
		assertTrue(ack.getBody().contains("Patient record saved"), ack.getBody());
	}

	/**
	 * The tenant's only source Patient, not the golden record MDM may have made from it.
	 */
	private JsonNode readSourcePatient(String tenant) throws Exception {
		ResponseEntity<String> search = get("/fhir/" + tenant + "/Patient?_format=json", login());
		assertEquals(HttpStatus.OK, search.getStatusCode(), search.getBody());
		List<JsonNode> sources = new ArrayList<>();
		for (JsonNode entry : objectMapper.readTree(search.getBody()).path("entry")) {
			if (!entry.path("resource").path("meta").path("tag").toString().contains("GOLDEN_RECORD")) {
				sources.add(entry.path("resource"));
			}
		}
		assertEquals(1, sources.size(), search.getBody());
		return sources.get(0);
	}

	private JsonNode readFhir(String tenant, String reference) throws Exception {
		ResponseEntity<String> response = get("/fhir/" + tenant + "/" + reference + "?_format=json", login());
		assertEquals(HttpStatus.OK, response.getStatusCode(), response.getBody());
		return objectMapper.readTree(response.getBody());
	}

	/**
	 * The golden Patient MDM made for the tenant's only patient, waiting for MDM to have run.
	 */
	private JsonNode awaitGoldenPatient(String tenant) throws Exception {
		String session = login();
		String path = "/fhir/" + tenant + "/Patient?_format=json&_tag="
			+ FhirSaveRequester.GOLDEN_SYSTEM_TAG + "%7C" + FhirSaveRequester.GOLDEN_RECORD;
		long deadline = System.currentTimeMillis() + 20_000;
		while (true) {
			ResponseEntity<String> search = get(path, session);
			assertEquals(HttpStatus.OK, search.getStatusCode(), search.getBody());
			JsonNode entries = objectMapper.readTree(search.getBody()).path("entry");
			if (entries.size() > 0) {
				assertEquals(1, entries.size(), search.getBody());
				return entries.get(0).path("resource");
			}
			assertTrue(System.currentTimeMillis() < deadline, "no golden record after 20 s: " + search.getBody());
			Thread.sleep(250);
		}
	}

	/** The REST read the patient pages use. */
	private JsonNode readPatient(String tenant, String patientId) throws Exception {
		ResponseEntity<String> response = get("/rest/tenant/" + tenant + "/patient/" + patientId, login());
		assertEquals(HttpStatus.OK, response.getStatusCode(), response.getBody());
		return objectMapper.readTree(response.getBody());
	}

	private JsonNode readPatientReported(String tenant, String patientId) throws Exception {
		ResponseEntity<String> response =
			get("/rest/tenant/" + tenant + "/patient/" + patientId + "?asNonGolden=true", login());
		assertEquals(HttpStatus.OK, response.getStatusCode(), response.getBody());
		return objectMapper.readTree(response.getBody());
	}

	private String url(String path) {
		return "http://localhost:" + port + "/iis" + path;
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
		headers.setAccept(List.of(MediaType.APPLICATION_JSON, MediaType.TEXT_PLAIN, MediaType.ALL));
		return restTemplate.exchange(url(path), HttpMethod.GET, new HttpEntity<>(headers), String.class);
	}
}
