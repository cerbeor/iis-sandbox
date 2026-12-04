package org.immregistries.iis.kernal.security;

import org.immregistries.iis.kernal.persisted.entities.UserAccess;
import org.immregistries.iis.kernal.persisted.repository.UserAccessRepository;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;

import java.util.Optional;

/**
 * Checks the credentials of an HTTP Basic request on the REST API.
 * <p>
 * Unlike the form login ({@link UsernamePasswordAuthenticationProvider}), it opens no session,
 * since every call carries its credentials, and it never registers an unknown user, since any
 * Authorization header would otherwise create an account. The password itself is checked by
 * {@link UserAccessUtil}, like for the form login.
 * <p>
 * Deliberately not a Spring bean: a second AuthenticationProvider bean would stop Spring Boot from
 * wiring the form login provider as the global one.
 */
public class RestBasicAuthenticationProvider implements AuthenticationProvider {

	private final UserAccessUtil userAccessUtil;
	private final UserAccessRepository userAccessRepository;

	public RestBasicAuthenticationProvider(UserAccessUtil userAccessUtil, UserAccessRepository userAccessRepository) {
		this.userAccessUtil = userAccessUtil;
		this.userAccessRepository = userAccessRepository;
	}

	@Override
	public Authentication authenticate(Authentication authentication) throws AuthenticationException {
		String username = authentication.getName();
		Optional<UserAccess> existing = userAccessRepository.findByAccessName(username);
		if (existing.isEmpty()) {
			throw new BadCredentialsException("Bad credentials");
		}
		if (!existing.get().isEnabled()) {
			throw new DisabledException("User is disabled");
		}
		UserAccess userAccess;
		try {
			userAccess = userAccessUtil.authenticateUserAccessUsernamePassword(username,
				(String) authentication.getCredentials());
		} catch (RuntimeException e) {
			// UserAccessUtil reports failures with HAPI's AuthenticationException, which Spring
			// Security would answer with a 500 rather than a 401.
			throw new BadCredentialsException("Bad credentials", e);
		}
		if (userAccess == null) {
			throw new BadCredentialsException("Bad credentials");
		}
		return userAccess;
	}

	@Override
	public boolean supports(Class<?> authentication) {
		return UsernamePasswordAuthenticationToken.class.isAssignableFrom(authentication);
	}
}
