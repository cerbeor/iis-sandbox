package org.immregistries.iis.kernal.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.util.matcher.RequestMatcher;

/**
 * HTTP Basic authentication for the REST API only.
 * <p>
 * The FHIR server reads Basic credentials itself (IisAuthorizationInterceptor), against the
 * tenant of the url, so this filter must leave every other path alone. Like Spring's own, it
 * stores the authentication for the current request only: no session is created.
 * <p>
 * Deliberately not a Spring bean: Spring Boot would also register a Filter bean in the servlet
 * container, outside the security chain.
 */
public class RestBasicAuthenticationFilter extends BasicAuthenticationFilter {

	private final RequestMatcher restPaths;

	public RestBasicAuthenticationFilter(AuthenticationManager authenticationManager,
			AuthenticationEntryPoint authenticationEntryPoint, RequestMatcher restPaths) {
		super(authenticationManager, authenticationEntryPoint);
		this.restPaths = restPaths;
	}

	@Override
	protected boolean shouldNotFilter(HttpServletRequest request) {
		return !restPaths.matches(request);
	}
}
