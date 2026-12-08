package org.immregistries.iis.kernal.controllers;

import com.nimbusds.jose.jwk.JWK;
import com.nimbusds.jose.jwk.JWKSet;
import org.immregistries.iis.kernal.controllers.servlet.TenantController;
import org.immregistries.iis.kernal.persisted.entities.Tenant;
import org.immregistries.iis.kernal.persisted.entities.UserAccess;
import org.immregistries.iis.kernal.persisted.repository.TenantRepository;
import org.immregistries.iis.kernal.services.KeyStoreService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.immregistries.iis.kernal.controllers.WellKnownKeyController.WELL_KNOWN_PATH_SUFFIX;

/**
 * Public keys of a Smart Health Card issuer, as a JWK Set ({"keys": [...]}).
 * <p>
 * The cards' issuer is {@code <base>/tenant/<tenantName>}, so verifiers fetch the keys of a tenant
 * anonymously: they are the keys of the tenant's owner, who signs its cards. Without a tenant in
 * the url, the signed-in user's own keys are listed.
 */
@RestController
@RequestMapping({ TenantController.TENANT_PATH + WELL_KNOWN_PATH_SUFFIX, WELL_KNOWN_PATH_SUFFIX })
public class WellKnownKeyController {

	public static final String WELL_KNOWN_PATH_SUFFIX = "/.well-known/jwks.json";

	@Autowired
	private KeyStoreService keyStoreService;
	@Autowired
	private TenantRepository tenantRepository;

	@GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
	public Map<String, Object> doGetWellKnown(
			@PathVariable(name = TenantController.TENANT_NAME, required = false) String tenantName,
			@AuthenticationPrincipal UserAccess userAccess) {
		UserAccess keyOwner;
		if (tenantName != null) {
			keyOwner = tenantRepository.findByOrganizationName(tenantName)
				.map(Tenant::getUserAccess)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown tenant " + tenantName));
		} else {
			keyOwner = userAccess;
		}
		List<JWK> publicKeys = keyOwner == null ? List.of() : keyStoreService.getKeys(keyOwner).stream()
			.map(iisKey -> iisKey.jwk().toPublicJWK())
			.collect(Collectors.toList());
		// toJSONObject() only writes public key parameters.
		return new JWKSet(publicKeys).toJSONObject();
	}

}
