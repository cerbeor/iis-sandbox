package org.immregistries.iis.kernal.model;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;

/**
 * An Organization known to a tenant, as stored in its FHIR partition: the senders of messages
 * (MSH-4), managing organizations (MSH-22), facilities, and the schools of roster messages.
 * <p>
 * Read-only view of the FHIR resource for the REST API; unrelated to the Tenant, which the
 * OrganizationMapper maps to an Organization of its own.
 */
public class IisOrganization implements Serializable {

	private static final long serialVersionUID = 1L;

	private String organizationId;
	private String name;
	private Boolean active;
	/**
	 * Display, or else code, of each type coding.
	 */
	private List<String> types = new ArrayList<>();
	private List<BusinessIdentifier> businessIdentifiers = new ArrayList<>();
	private List<ModelAddress> addresses = new ArrayList<>();
	private List<ModelPhone> phones = new ArrayList<>();
	/**
	 * Reference to the parent Organization, e.g. "Organization/123".
	 */
	private String partOfId;
	private Date updatedDate;

	public String getOrganizationId() {
		return organizationId;
	}

	public void setOrganizationId(String organizationId) {
		this.organizationId = organizationId;
	}

	public String getName() {
		return name;
	}

	public void setName(String name) {
		this.name = name;
	}

	public Boolean getActive() {
		return active;
	}

	public void setActive(Boolean active) {
		this.active = active;
	}

	public List<String> getTypes() {
		return types;
	}

	public void setTypes(List<String> types) {
		this.types = types;
	}

	public List<BusinessIdentifier> getBusinessIdentifiers() {
		return businessIdentifiers;
	}

	public void setBusinessIdentifiers(List<BusinessIdentifier> businessIdentifiers) {
		this.businessIdentifiers = businessIdentifiers;
	}

	public List<ModelAddress> getAddresses() {
		return addresses;
	}

	public void setAddresses(List<ModelAddress> addresses) {
		this.addresses = addresses;
	}

	public List<ModelPhone> getPhones() {
		return phones;
	}

	public void setPhones(List<ModelPhone> phones) {
		this.phones = phones;
	}

	public String getPartOfId() {
		return partOfId;
	}

	public void setPartOfId(String partOfId) {
		this.partOfId = partOfId;
	}

	public Date getUpdatedDate() {
		return updatedDate;
	}

	public void setUpdatedDate(Date updatedDate) {
		this.updatedDate = updatedDate;
	}
}
