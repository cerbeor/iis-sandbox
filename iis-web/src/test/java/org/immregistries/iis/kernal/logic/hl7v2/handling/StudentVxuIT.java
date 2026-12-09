package org.immregistries.iis.kernal.logic.hl7v2.handling;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.immregistries.iis.kernal.Application;
import org.immregistries.iis.kernal.mapping.mappers.fields.StudentSchoolInfoMapper;
import org.immregistries.iis.kernal.mapping.mappers.resources.PatientMapper;
import org.immregistries.iis.kernal.model.IisStudent;
import org.immregistries.iis.kernal.model.StudentSchoolInfo;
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
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;

/**
 * The student skeleton end to end: a VXU recognised as a student message is stored as a FHIR
 * Patient marked with the student profile and carrying the school information extension, and reads
 * back as a StudentReported. Recognising the message and reading the school information are
 * placeholders for now, so the test stubs them on the real handler.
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
class StudentVxuIT {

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
	private V2IncomingMessageHandler handler;

	@LocalServerPort
	private int port;

	private static Date day(int year, int month, int dayOfMonth) {
		return Date.from(LocalDate.of(year, month, dayOfMonth).atStartOfDay(ZoneId.systemDefault()).toInstant());
	}

	@Test
	void aPlainVxuStaysAPlainPatient() throws Exception {
		JsonNode patient = submitSampleVxuAndReadPatient("plain-vxu-tenant");

		assertFalse(patient.path("meta").path("profile").toString().contains(PatientMapper.STUDENT_PROFILE),
			patient.toString());
		assertFalse(patient.path("extension").toString().contains(StudentSchoolInfoMapper.STUDENT_SCHOOL_INFO_EXTENSION),
			patient.toString());
		JsonNode reported = readPatientReported("plain-vxu-tenant", patient.path("id").asText());
		assertFalse(reported.has("schoolInfo"), reported.toString());
	}

	@Test
	void aStudentVxuIsStoredWithItsProfileAndSchoolInformation() throws Exception {
		doReturn(true).when(handler).isStudentMessage(any());
		doAnswer(invocation -> {
			StudentSchoolInfo schoolInfo = new StudentSchoolInfo();
			schoolInfo.setGradeLevel("05");
			schoolInfo.setSchoolYear("2026-2027");
			schoolInfo.setEnrollmentStart(day(2026, 8, 25));
			schoolInfo.setEnrollmentEnd(day(2027, 6, 11));
			((IisStudent) invocation.getArgument(1)).setSchoolInfo(schoolInfo);
			return null;
		}).when(handler).processStudentSchoolInfo(any(), any(), any(), anyBoolean());

		JsonNode patient = submitSampleVxuAndReadPatient("student-vxu-tenant");

		assertTrue(patient.path("meta").path("profile").toString().contains("\"" + PatientMapper.STUDENT_PROFILE + "\""),
			patient.toString());
		JsonNode schoolInfoExtension = null;
		for (JsonNode extension : patient.path("extension")) {
			if (StudentSchoolInfoMapper.STUDENT_SCHOOL_INFO_EXTENSION.equals(extension.path("url").asText())) {
				schoolInfoExtension = extension;
			}
		}
		assertNotNull(schoolInfoExtension, patient.toString());
		String stored = schoolInfoExtension.toString();
		assertTrue(stored.contains("\"valueCode\":\"05\""), stored);
		assertTrue(stored.contains("\"valueString\":\"2026-2027\""), stored);
		assertTrue(stored.contains("\"start\":\"2026-08-25\"") && stored.contains("\"end\":\"2027-06-11\""), stored);

		JsonNode schoolInfo = readPatientReported("student-vxu-tenant", patient.path("id").asText()).path("schoolInfo");
		assertEquals("05", schoolInfo.path("gradeLevel").asText(), schoolInfo.toString());
		assertEquals("2026-2027", schoolInfo.path("schoolYear").asText(), schoolInfo.toString());
		assertEquals(day(2026, 8, 25).toInstant(),
			OffsetDateTime.parse(schoolInfo.path("enrollmentStart").asText()).toInstant(), schoolInfo.toString());
		assertEquals(day(2027, 6, 11).toInstant(),
			OffsetDateTime.parse(schoolInfo.path("enrollmentEnd").asText()).toInstant(), schoolInfo.toString());
	}

	/**
	 * Sends the sandbox's sample VXU to a tenant of its own and returns the source Patient it
	 * stored, not the golden record MDM may have made from it.
	 */
	private JsonNode submitSampleVxuAndReadPatient(String tenant) throws Exception {
		String session = login();
		assertEquals(HttpStatus.OK, get("/rest/tenant/" + tenant + "/message", session).getStatusCode());
		ResponseEntity<String> sample = get("/rest/tenant/" + tenant + "/pop/sample", session);
		assertEquals(HttpStatus.OK, sample.getStatusCode());

		HttpHeaders headers = new HttpHeaders();
		headers.setContentType(MediaType.TEXT_PLAIN);
		headers.add(HttpHeaders.COOKIE, session);
		ResponseEntity<String> ack = restTemplate.exchange(url("/rest/tenant/" + tenant + "/pop"), HttpMethod.POST,
			new HttpEntity<>(sample.getBody(), headers), String.class);
		assertEquals(HttpStatus.OK, ack.getStatusCode());
		assertTrue(ack.getBody().contains("MSA|"), ack.getBody());

		ResponseEntity<String> search = get("/fhir/" + tenant + "/Patient?_format=json", session);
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
