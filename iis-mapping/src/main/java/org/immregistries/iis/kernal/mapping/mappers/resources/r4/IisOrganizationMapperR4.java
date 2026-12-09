package org.immregistries.iis.kernal.mapping.mappers.resources.r4;

import ca.uhn.fhir.jpa.starter.annotations.OnR4Condition;
import org.apache.commons.lang3.StringUtils;
import org.hl7.fhir.r4.model.Address;
import org.hl7.fhir.r4.model.CodeableConcept;
import org.hl7.fhir.r4.model.Coding;
import org.hl7.fhir.r4.model.ContactPoint;
import org.hl7.fhir.r4.model.Identifier;
import org.hl7.fhir.r4.model.Organization;
import org.immregistries.iis.kernal.mapping.mappers.fields.r4.BusinessIdentifierMapperR4;
import org.immregistries.iis.kernal.mapping.mappers.fields.r4.ModelAddressMapperR4;
import org.immregistries.iis.kernal.mapping.mappers.fields.r4.ModelPhoneMapperR4;
import org.immregistries.iis.kernal.mapping.mappers.resources.IisOrganizationMapper;
import org.immregistries.iis.kernal.model.IisOrganization;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Conditional;
import org.springframework.stereotype.Service;

@Service
@Conditional(OnR4Condition.class)
public class IisOrganizationMapperR4 extends IisOrganizationMapper<Organization> {

	@Autowired
	private BusinessIdentifierMapperR4 businessIdentifierMapper;
	@Autowired
	private ModelAddressMapperR4 modelAddressMapper;
	@Autowired
	private ModelPhoneMapperR4 modelPhoneMapper;

	@Override
	public IisOrganization localObject(Organization organization) {
		if (organization == null) {
			return null;
		}
		IisOrganization iisOrganization = new IisOrganization();
		iisOrganization.setOrganizationId(organization.getIdElement().getIdPart());
		iisOrganization.setName(organization.getName());
		if (organization.hasActive()) {
			iisOrganization.setActive(organization.getActive());
		}
		for (CodeableConcept type : organization.getType()) {
			for (Coding coding : type.getCoding()) {
				String label = StringUtils.defaultIfBlank(coding.getDisplay(), coding.getCode());
				if (StringUtils.isNotBlank(label)) {
					iisOrganization.getTypes().add(label);
				}
			}
			if (!type.hasCoding() && type.hasText()) {
				iisOrganization.getTypes().add(type.getText());
			}
		}
		for (Identifier identifier : organization.getIdentifier()) {
			iisOrganization.getBusinessIdentifiers().add(businessIdentifierMapper.localObject(identifier));
		}
		for (Address address : organization.getAddress()) {
			iisOrganization.getAddresses().add(modelAddressMapper.localObject(address));
		}
		for (ContactPoint telecom : organization.getTelecom()) {
			iisOrganization.getPhones().add(modelPhoneMapper.localObject(telecom));
		}
		if (organization.hasPartOf()) {
			iisOrganization.setPartOfId(organization.getPartOf().getReference());
		}
		iisOrganization.setUpdatedDate(organization.getMeta().getLastUpdated());
		return iisOrganization;
	}
}
