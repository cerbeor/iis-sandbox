package org.immregistries.iis.kernal.mapping.mappers.resources.r5;

import ca.uhn.fhir.jpa.starter.annotations.OnR5Condition;
import org.apache.commons.lang3.StringUtils;
import org.hl7.fhir.r5.model.CodeableConcept;
import org.hl7.fhir.r5.model.Coding;
import org.hl7.fhir.r5.model.ContactPoint;
import org.hl7.fhir.r5.model.ExtendedContactDetail;
import org.hl7.fhir.r5.model.Identifier;
import org.hl7.fhir.r5.model.Organization;
import org.immregistries.iis.kernal.mapping.mappers.fields.r5.BusinessIdentifierMapperR5;
import org.immregistries.iis.kernal.mapping.mappers.fields.r5.ModelAddressMapperR5;
import org.immregistries.iis.kernal.mapping.mappers.fields.r5.ModelPhoneMapperR5;
import org.immregistries.iis.kernal.mapping.mappers.resources.IisOrganizationMapper;
import org.immregistries.iis.kernal.model.IisOrganization;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Conditional;
import org.springframework.stereotype.Service;

@Service
@Conditional(OnR5Condition.class)
public class IisOrganizationMapperR5 extends IisOrganizationMapper<Organization> {

	@Autowired
	private BusinessIdentifierMapperR5 businessIdentifierMapper;
	@Autowired
	private ModelAddressMapperR5 modelAddressMapper;
	@Autowired
	private ModelPhoneMapperR5 modelPhoneMapper;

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
		// R5 keeps an organization's address and telecom in its contacts
		for (ExtendedContactDetail contact : organization.getContact()) {
			if (contact.hasAddress()) {
				iisOrganization.getAddresses().add(modelAddressMapper.localObject(contact.getAddress()));
			}
			for (ContactPoint telecom : contact.getTelecom()) {
				iisOrganization.getPhones().add(modelPhoneMapper.localObject(telecom));
			}
		}
		if (organization.hasPartOf()) {
			iisOrganization.setPartOfId(organization.getPartOf().getReference());
		}
		iisOrganization.setUpdatedDate(organization.getMeta().getLastUpdated());
		return iisOrganization;
	}
}
