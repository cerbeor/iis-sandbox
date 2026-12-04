package org.immregistries.iis.kernal.controllers.rest.filters;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.apache.commons.lang3.StringUtils;
import org.apache.commons.lang3.math.NumberUtils;
import org.immregistries.iis.kernal.IisRequestAttribute;
import org.immregistries.iis.kernal.controllers.IisRestPath;
import org.immregistries.iis.kernal.persisted.entities.Tenant;
import org.immregistries.iis.kernal.security.RequestTenantUtil;
import org.immregistries.iis.kernal.security.TenantAuthService;
import org.immregistries.iis.kernal.security.UserAccessUtil;
import org.immregistries.iis.kernal.services.api.IDeployedApiUrlService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Service
@WebFilter
public class RestTenantUrlFilter extends OncePerRequestFilter {

	private final AntPathMatcher antPathMatcher = new AntPathMatcher();
	private final String tenantPattern;
	private final String patientManifestPattern;
	private final String storedManifestPattern;
	private final String soapPattern;
	private final String fhirMessagingSoapPattern;
	@Autowired
	public RestTenantUrlFilter(IDeployedApiUrlService deployedApiUrlService) {
		String tenantRestPath = deployedApiUrlService.getContextPath() + IisRestPath.BasePath.REST_PATH + IisRestPath.BasePath.TENANT_PATH;
		tenantPattern = tenantRestPath + "/**";
		patientManifestPattern = deployedApiUrlService.getContextPath() + IisRestPath.PATIENT_MANIFEST_FULL_PATH + "/**";
		storedManifestPattern = deployedApiUrlService.getContextPath() + IisRestPath.SH_LINKS_STORED_MANIFEST_FULL_PATH + "/**";
		soapPattern = tenantRestPath + "/*" + IisRestPath.BasePath.SOAP_PATH;
		fhirMessagingSoapPattern = tenantRestPath + "/*" + IisRestPath.BasePath.FHIR_MESSAGING_PATH + IisRestPath.BasePath.SOAP_PATH;
	}



	private static final Logger logger = LoggerFactory.getLogger(RestTenantUrlFilter.class);


	@Autowired
	private TenantAuthService tenantAuthService;
	@Autowired
	private RequestTenantUtil requestTenantUtil;
	@Autowired
	private UserAccessUtil userAccessUtil;

	@Override
	public void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
			throws ServletException, IOException {
		String path = request.getRequestURI();
		if (antPathMatcher.match(tenantPattern, path)) {
			String remainingPath = antPathMatcher.extractPathWithinPattern(tenantPattern, path);
			int slashIndex = remainingPath.indexOf('/');
			String tenantName;
			if (slashIndex > 0) {
				tenantName = remainingPath.substring(0, slashIndex);
			} else {
				tenantName = remainingPath;
			}
			/*
			 * /rest/tenant and /rest/tenant/{tenantId} manage the tenants themselves: no tenant
			 * name in the url, and numeric names are not allowed for tenants anyway.
			 */
			if (StringUtils.isBlank(tenantName) || NumberUtils.isCreatable(tenantName)) {
				filterChain.doFilter(request, response);
				return;
			}
			Tenant tenant;
			try {
				tenant = tenantAuthService.authenticateTenant(userAccessUtil.getUserAccess(), tenantName);
			} catch (Exception e) {
				logger.debug("Could not authenticate tenant {}: {}", tenantName, e.getMessage());
				tenant = null;
			}
			if (tenant != null) {
				request.setAttribute(IisRequestAttribute.TENANT_NAME_URL, tenantName);
				requestTenantUtil.setTenantForRequest(tenant, request);
			} else if (!authenticatesItself(path)) {
				response.sendError(HttpServletResponse.SC_FORBIDDEN, "No access to tenant " + tenantName);
				return;
			}
		}
		filterChain.doFilter(request, response);
	}

	/**
	 * Endpoints whose callers prove their access later, without a session on the tenant: Smart
	 * Health Link manifests with their passcode, SOAP submissions with credentials in the message.
	 */
	private boolean authenticatesItself(String path) {
		return antPathMatcher.match(patientManifestPattern, path)
			|| antPathMatcher.match(storedManifestPattern, path)
			|| antPathMatcher.match(soapPattern, path)
			|| antPathMatcher.match(fhirMessagingSoapPattern, path);
	}
}
