package org.immregistries.iis.kernal.security;

import org.immregistries.iis.kernal.controllers.IisRestPath;
import org.immregistries.iis.kernal.controllers.JwtSmartAuthController;
import org.immregistries.iis.kernal.controllers.WellKnownKeyController;
import org.immregistries.iis.kernal.controllers.servlet.HomeController;
import org.immregistries.iis.kernal.controllers.servlet.PopController;
import org.immregistries.iis.kernal.controllers.servlet.SoapDescriptionController;
import org.immregistries.iis.kernal.controllers.servlet.TenantController;
import org.immregistries.iis.kernal.controllers.servlet.util.UrlTenantUtil;
import org.immregistries.iis.kernal.enums.UserRole;
import org.immregistries.iis.kernal.persisted.repository.UserAccessRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.savedrequest.HttpSessionRequestCache;
import org.springframework.security.web.savedrequest.RequestCache;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;

import java.util.List;

import static org.immregistries.iis.kernal.HapiFhirServerRegistrationConfig.FHIR_SERVER_PATH_EXTENSION;
import static org.immregistries.iis.kernal.controllers.IisRestPath.SH_LINKS_STORED_MANIFEST_FULL_PATH;
import static org.immregistries.iis.kernal.controllers.IisRestPath.SH_LINK_CONTENT_PATH;
import static org.immregistries.iis.kernal.controllers.servlet.LoginFormController.LOGIN_PARAM_PASSWORD;
import static org.immregistries.iis.kernal.controllers.servlet.LoginFormController.LOGIN_PARAM_USERID;

@Configuration
public class ServerSecurityConfig {
	public static final String LOGIN_PATH = "/login";
	public static final String LOGIN_FORM_PATH = "/loginForm";
	public static final String LOGOUT_PATH = "/logout";
	public static final String COOKIE_NAME = "JSESSIONID";
	private final Logger logger = LoggerFactory.getLogger(this.getClass());

	@Autowired
	private UrlTenantUtil urlTenantUtil;
	@Autowired
	private UserAccessUtil userAccessUtil;
	@Autowired
	private UserAccessRepository userAccessRepository;

	/**
	 * upgraded with AI, TODO verify
	 */
	@Bean
	public SecurityFilterChain filterChain(HttpSecurity http, IisOAuthSuccessHandler iisOAuthSuccessHandler,
			FormAuthenticationSuccessHandler formAuthenticationSuccessHandler, RequestCache requestCache)
			throws Exception {
		http.requestCache(cache -> cache.requestCache(requestCache));
		http.authorizeHttpRequests((authorize) -> authorize
			.requestMatchers(HttpMethod.GET,
				"/",
				HomeController.HOME_BASE_PATH,
				PopController.POP_BASE_PATH,
				IisRestPath.BasePath.SUBSCRIPTION_TOPIC_PATH + "/**",
				"/img/**",
				"/app", "/app/**")
						.permitAll()
			.requestMatchers(
				IisRestPath.PATIENT_MANIFEST_FULL_PATH + "/**",
				SH_LINKS_STORED_MANIFEST_FULL_PATH + "/*",
				TenantController.TENANT_PATH + WellKnownKeyController.WELL_KNOWN_PATH_SUFFIX,
						SH_LINK_CONTENT_PATH + "/*")
						.permitAll() // ShLinks
			.requestMatchers(LOGIN_FORM_PATH, "/oauth2/**", LOGIN_PATH)
			.permitAll()
			// Session probe of the SPA: must answer whether signed in or not.
			.requestMatchers(HttpMethod.GET, IisRestPath.BasePath.REST_PATH + IisRestPath.BasePath.AUTHENTICATION_PATH)
			.permitAll()
			// CDC WSDL submissions carry their own credentials inside the SOAP message.
			.requestMatchers(HttpMethod.POST, soapSubmissionPaths())
			.permitAll()
			.requestMatchers(IisRestPath.REST_ADMIN_PATH + "/**")
			.hasRole(UserRole.ADMIN.name())
						// API AUTHORIZATION AND AUTHENTICATION SEPARATED
					.requestMatchers(FHIR_SERVER_PATH_EXTENSION + "/**",
						SoapDescriptionController.SOAP_BASE_PATH,
						JwtSmartAuthController.WELL_KNOWN_SMART_CONFIGURATION,
						JwtSmartAuthController.REGISTER_CLIENT,
						JwtSmartAuthController.TOKEN)
						.permitAll()
			// Everything else, the rest of /rest/** included, needs a session (or Basic credentials on /rest).
			.anyRequest().authenticated()
		);

		http.formLogin((form) -> form
						.usernameParameter(LOGIN_PARAM_USERID)
						.passwordParameter(LOGIN_PARAM_PASSWORD)
						.loginPage(LOGIN_FORM_PATH) // Page where redirected when unauthorised
						.loginProcessingUrl(LOGIN_PATH) // url for login request to be processed (hollow)
			.successHandler(formAuthenticationSuccessHandler));
		http.oauth2Login((oauth2) -> oauth2
						.defaultSuccessUrl(HomeController.HOME_BASE_PATH)
			.successHandler(iisOAuthSuccessHandler));

		http.logout((logout) -> logout
						.logoutRequestMatcher(new AntPathRequestMatcher(LOGOUT_PATH)) // Use RequestMatcher
						.logoutSuccessUrl(LOGIN_FORM_PATH)
			.deleteCookies(COOKIE_NAME));

		/*
		 * formLogin installs LoginUrlAuthenticationEntryPoint globally, which would answer an
		 * unauthenticated API call with a 302 to the login page. The REST API answers 401
		 * instead, which the SPA treats as an ended session. No WWW-Authenticate challenge is
		 * sent, or browsers would show their own login prompt over the SPA: Basic clients send
		 * their credentials up front (curl -u, Postman...).
		 */
		RequestMatcher restPaths = new AntPathRequestMatcher(IisRestPath.BasePath.REST_PATH + "/**");
		HttpStatusEntryPoint restEntryPoint = new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED);
		http.exceptionHandling(exceptionHandling -> exceptionHandling.defaultAuthenticationEntryPointFor(
			restEntryPoint, restPaths));

		// HTTP Basic, without a session, for API clients of /rest/** (see RestBasicAuthenticationFilter).
		http.addFilterAt(new RestBasicAuthenticationFilter(
				new ProviderManager(new RestBasicAuthenticationProvider(userAccessUtil, userAccessRepository)),
				restEntryPoint, restPaths),
			BasicAuthenticationFilter.class);

		http.csrf(AbstractHttpConfigurer::disable);
		return http.build();
	}

	@Bean
	public FormAuthenticationSuccessHandler formAuthenticationSuccessHandler(HttpSecurity http, RequestCache requestCache) {
		FormAuthenticationSuccessHandler formAuthenticationSuccessHandler = new FormAuthenticationSuccessHandler();
		formAuthenticationSuccessHandler.setRequestCache(requestCache);
		return formAuthenticationSuccessHandler;
	}

	@Bean
	public RequestCache requestCache(HttpSecurity http) {
		return new HttpSessionRequestCache();
	}

	/**
	 * The SOAP submission endpoints, with or without a tenant and under /rest or not, plus the
	 * FHIR messaging variant: their callers authenticate inside the message, not with a session.
	 */
	private String[] soapSubmissionPaths() {
		String soap = IisRestPath.BasePath.SOAP_PATH;
		String fhirMessagingSoap = IisRestPath.BasePath.FHIR_MESSAGING_PATH + soap;
		String rest = IisRestPath.BasePath.REST_PATH;
		return new String[]{
			soap,
			urlTenantUtil.securityConfigUrl(soap),
			rest + soap,
			rest + urlTenantUtil.securityConfigUrl(soap),
			urlTenantUtil.securityConfigUrl(fhirMessagingSoap),
			rest + fhirMessagingSoap,
			rest + urlTenantUtil.securityConfigUrl(fhirMessagingSoap),
		};
	}

	private void addTenantifiedRequestMatcher(List<RequestMatcher> matchers, String pathSuffix) {
		String tenantified = urlTenantUtil.securityConfigUrl(pathSuffix);
		matchers.add(new AntPathRequestMatcher(pathSuffix));
		matchers.add(new AntPathRequestMatcher(tenantified));
	}

}
