package org.immregistries.iis.kernal.security;

import org.immregistries.iis.kernal.Application;
import org.immregistries.iis.kernal.persisted.repository.TenantRepository;
import org.immregistries.iis.kernal.persisted.repository.UserAccessRepository;
import org.immregistries.iis.kernal.services.KeyStoreService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.*;
import org.springframework.test.context.junit.jupiter.SpringExtension;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Who may call the REST API: ServerSecurityConfig requires a session everywhere under /rest,
 * except the SPA's session probe and the SOAP submissions, which authenticate inside the
 * message; RestTenantUrlFilter then only lets a user into their own tenants. API clients may use
 * HTTP Basic instead of a session (RestBasicAuthenticationFilter).
 */
@ExtendWith(SpringExtension.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, classes = {Application.class}, properties =
	{
		"spring.datasource.url=jdbc:h2:mem:db-rest-access",
		"spring.batch.job.enabled=false",
		"hapi.fhir.fhir_version=r4",
		"hapi.fhir.cr_enabled=false",
		"hapi.fhir.mdm_enabled=false",
		"springdoc.swagger-ui.enabled=false",
		"hapi.fhir.partitioning.request_tenant_partitioning_mode=true",
		"IIS_MYSQL_URL=jdbc:h2:mem:usersTenantsRestAccess",
		"ENV_IIS_JWT_SECRET=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
		"jpa.properties.hibernate.dialect=ca.uhn.fhir.jpa.model.dialect.HapiFhirH2Dialect",
		"hibernate.dialect=ca.uhn.fhir.jpa.model.dialect.HapiFhirH2Dialect",
		"server.servlet.context-path=/iis",

		"iis.deployment.admin.user=bootstrapadmin",
		"iis.deployment.admin.password=Sup3rSecretAdmin",
		"iis.deployment.admin.create-if-not-exists=true",
	})
class RestApiAccessIT {

	private static final String SOAP_ENVELOPE =
		"<soap:Envelope xmlns:soap=\"http://www.w3.org/2003/05/soap-envelope\"><soap:Body/></soap:Envelope>";

	private final TestRestTemplate restTemplate = new TestRestTemplate();

	@Autowired
	private TenantRepository tenantRepository;
	@Autowired
	private UserAccessRepository userAccessRepository;
	@Autowired
	private KeyStoreService keyStoreService;

	@LocalServerPort
	private int port;

	private String url(String path) {
		return "http://localhost:" + port + "/iis" + path;
	}

	private String login() {
		return login("bootstrapadmin", "Sup3rSecretAdmin");
	}

	/** @return the JSESSIONID cookie of a successful login. */
	private String login(String username, String password) {
		HttpHeaders headers = new HttpHeaders();
		headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
		headers.add("X-Requested-With", "XMLHttpRequest");
		MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
		form.add("USERID", username);
		form.add("PASSWORD", password);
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
		if (sessionCookie != null) {
			headers.add(HttpHeaders.COOKIE, sessionCookie);
		}
		return restTemplate.exchange(url(path), HttpMethod.GET, new HttpEntity<>(headers), String.class);
	}

	private ResponseEntity<String> getWithBasic(String path, String username, String password) {
		HttpHeaders headers = new HttpHeaders();
		headers.setBasicAuth(username, password);
		return restTemplate.exchange(url(path), HttpMethod.GET, new HttpEntity<>(headers), String.class);
	}

	private ResponseEntity<String> postJson(String path, String sessionCookie, String body) {
		HttpHeaders headers = new HttpHeaders();
		headers.setContentType(MediaType.APPLICATION_JSON);
		headers.add(HttpHeaders.COOKIE, sessionCookie);
		return restTemplate.exchange(url(path), HttpMethod.POST, new HttpEntity<>(body, headers), String.class);
	}

	private ResponseEntity<String> postSoap(String path) {
		HttpHeaders headers = new HttpHeaders();
		headers.setContentType(MediaType.parseMediaType("application/soap+xml"));
		return restTemplate.exchange(url(path), HttpMethod.POST, new HttpEntity<>(SOAP_ENVELOPE, headers), String.class);
	}

	@Test
	void sessionProbeAnswersWithoutASession() {
		assertEquals(HttpStatus.OK, get("/rest/authentication", null).getStatusCode());
	}

	@Test
	void restEndpointsRejectCallsWithoutASessionWith401() {
		for (String path : List.of("/rest/tenant", "/rest/flavors", "/rest/tenant/some-tenant/patient",
			"/rest/tenant/some-tenant/message", "/rest/fits/example/all")) {
			assertEquals(HttpStatus.UNAUTHORIZED, get(path, null).getStatusCode(), path);
		}
	}

	@Test
	void restEndpointsAnswerWithASession() {
		String session = login();
		assertEquals(HttpStatus.OK, get("/rest/tenant", session).getStatusCode());
		assertEquals(HttpStatus.OK, get("/rest/flavors", session).getStatusCode());
	}

	/**
	 * Whatever the SOAP server makes of an empty envelope, Spring Security must let it through:
	 * the credentials are checked inside the message.
	 */
	@Test
	void soapSubmissionsGoThroughWithoutASession() {
		for (String path : List.of("/soap", "/rest/soap", "/tenant/soap-tenant/soap", "/rest/tenant/soap-tenant/soap")) {
			HttpStatusCode status = postSoap(path).getStatusCode();
			assertNotEquals(HttpStatus.UNAUTHORIZED, status, path);
			assertNotEquals(HttpStatus.FORBIDDEN, status, path);
		}
	}

	@Test
	void onlySoapPostsAreExempted() {
		assertEquals(HttpStatus.UNAUTHORIZED, get("/rest/soap", null).getStatusCode());
	}

	@Test
	void anonymousSoapSubmissionDoesNotRegisterTheTenantInTheUrl() {
		postSoap("/rest/tenant/never-registered/soap");
		assertTrue(tenantRepository.findByOrganizationName("never-registered").isEmpty());
	}

	@Test
	void usersCanOnlyReachTheirOwnTenants() {
		String admin = login();
		// Opening an unknown tenant registers it for the signed-in user.
		assertEquals(HttpStatus.OK, get("/rest/tenant/admin-owned/message", admin).getStatusCode());
		assertEquals(HttpStatus.OK, postJson("/rest/admin/users", admin,
			"{\"accessName\":\"other-user\",\"password\":\"OtherUserPass1\"}").getStatusCode());

		String other = login("other-user", "OtherUserPass1");
		assertEquals(HttpStatus.FORBIDDEN, get("/rest/tenant/admin-owned/message", other).getStatusCode());
	}

	@Test
	void basicCredentialsReachTheRestApiWithoutOpeningASession() {
		ResponseEntity<String> response = getWithBasic("/rest/tenant", "bootstrapadmin", "Sup3rSecretAdmin");

		assertEquals(HttpStatus.OK, response.getStatusCode());
		List<String> cookies = response.getHeaders().getOrEmpty(HttpHeaders.SET_COOKIE);
		assertTrue(cookies.stream().noneMatch(cookie -> cookie.startsWith("JSESSIONID=")), cookies.toString());
	}

	@Test
	void wrongBasicCredentialsAreRejectedWith401WithoutABrowserChallenge() {
		ResponseEntity<String> response = getWithBasic("/rest/tenant", "bootstrapadmin", "wrong-password");

		assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
		assertNull(response.getHeaders().getFirst(HttpHeaders.WWW_AUTHENTICATE),
			"a WWW-Authenticate challenge would make browsers prompt over the SPA");
	}

	@Test
	void basicCredentialsOfAnUnknownUserNeitherAuthenticateNorRegisterIt() {
		assertEquals(HttpStatus.UNAUTHORIZED,
			getWithBasic("/rest/tenant", "never-seen-basic-user", "SomePassword1").getStatusCode());
		assertTrue(userAccessRepository.findByAccessName("never-seen-basic-user").isEmpty());
	}

	@Test
	void basicUsersCanOnlyReachTheirOwnTenants() {
		String admin = login();
		assertEquals(HttpStatus.OK, get("/rest/tenant/admin-basic-owned/message", admin).getStatusCode());
		assertEquals(HttpStatus.OK, postJson("/rest/admin/users", admin,
			"{\"accessName\":\"basic-other\",\"password\":\"BasicOtherPass1\"}").getStatusCode());

		assertEquals(HttpStatus.OK,
			getWithBasic("/rest/tenant/admin-basic-owned/message", "bootstrapadmin", "Sup3rSecretAdmin").getStatusCode());
		assertEquals(HttpStatus.FORBIDDEN,
			getWithBasic("/rest/tenant/admin-basic-owned/message", "basic-other", "BasicOtherPass1").getStatusCode());
	}

	/**
	 * Verifiers of a Smart Health Card fetch its issuer's keys anonymously: the issuer is the
	 * tenant, and its keys are those of the tenant's owner.
	 */
	@Test
	void tenantJwksListsTheOwnersPublicKeysToAnonymousVerifiers() throws Exception {
		String admin = login();
		assertEquals(HttpStatus.OK, get("/rest/tenant/jwks-tenant/message", admin).getStatusCode());
		keyStoreService.getIisSigningKeyOrCreate(null,
			userAccessRepository.findByAccessName("bootstrapadmin").orElseThrow(),
			tenantRepository.findByOrganizationName("jwks-tenant").orElseThrow());

		ResponseEntity<String> response = get("/tenant/jwks-tenant/.well-known/jwks.json", null);

		assertEquals(HttpStatus.OK, response.getStatusCode());
		JsonNode keys = new ObjectMapper().readTree(response.getBody()).path("keys");
		assertTrue(keys.isArray() && keys.size() > 0, response.getBody());
		for (JsonNode key : keys) {
			assertEquals("EC", key.path("kty").asText(), response.getBody());
			assertTrue(key.hasNonNull("x") && key.hasNonNull("y"), response.getBody());
			assertFalse(key.has("d"), "the private key must never be published");
		}
	}

	@Test
	void jwksOfAnUnknownTenantIsNotFound() {
		assertEquals(HttpStatus.NOT_FOUND, get("/tenant/no-such-tenant/.well-known/jwks.json", null).getStatusCode());
	}
}
