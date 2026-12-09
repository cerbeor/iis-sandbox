package org.immregistries.iis.kernal.mapping.mappers.fields.r5;

import ca.uhn.fhir.jpa.starter.annotations.OnR5Condition;
import ca.uhn.fhir.model.api.TemporalPrecisionEnum;
import org.apache.commons.lang3.StringUtils;
import org.hl7.fhir.r5.model.DateTimeType;
import org.hl7.fhir.r5.model.Extension;
import org.hl7.fhir.r5.model.Period;
import org.hl7.fhir.r5.model.Reference;
import org.hl7.fhir.r5.model.StringType;
import org.immregistries.iis.kernal.mapping.mappers.fields.StudentSchoolInfoMapper;
import org.immregistries.iis.kernal.model.StudentSchoolInfo;
import org.springframework.context.annotation.Conditional;
import org.springframework.stereotype.Service;

@Service
@Conditional(OnR5Condition.class)
public class StudentSchoolInfoMapperR5 extends StudentSchoolInfoMapper<Extension> {

	@Override
	public Extension fhirObject(StudentSchoolInfo schoolInfo) {
		if (schoolInfo == null || schoolInfo.isBlank()) {
			return null;
		}
		Extension extension = new Extension(STUDENT_SCHOOL_INFO_EXTENSION);
		if (StringUtils.isNotBlank(schoolInfo.getSchoolOrganizationId())) {
			extension.addExtension(SCHOOL_EXTENSION, new Reference(schoolInfo.getSchoolOrganizationId()));
		}
		if (StringUtils.isNotBlank(schoolInfo.getSchoolYear())) {
			extension.addExtension(SCHOOL_YEAR_EXTENSION, new StringType(schoolInfo.getSchoolYear()));
		}
		if (schoolInfo.getEnrollmentStart() != null || schoolInfo.getEnrollmentEnd() != null) {
			Period period = new Period();
			if (schoolInfo.getEnrollmentStart() != null) {
				period.setStartElement(new DateTimeType(schoolInfo.getEnrollmentStart(), TemporalPrecisionEnum.DAY));
			}
			if (schoolInfo.getEnrollmentEnd() != null) {
				period.setEndElement(new DateTimeType(schoolInfo.getEnrollmentEnd(), TemporalPrecisionEnum.DAY));
			}
			extension.addExtension(ENROLLMENT_PERIOD_EXTENSION, period);
		}
		return extension;
	}

	@Override
	public StudentSchoolInfo localObject(Extension extension) {
		if (extension == null) {
			return null;
		}
		StudentSchoolInfo schoolInfo = new StudentSchoolInfo();
		Extension school = extension.getExtensionByUrl(SCHOOL_EXTENSION);
		if (school != null && school.getValue() instanceof Reference) {
			schoolInfo.setSchoolOrganizationId(((Reference) school.getValue()).getReference());
		}
		Extension schoolYear = extension.getExtensionByUrl(SCHOOL_YEAR_EXTENSION);
		if (schoolYear != null && schoolYear.hasValue()) {
			schoolInfo.setSchoolYear(schoolYear.getValue().primitiveValue());
		}
		Extension enrollmentPeriod = extension.getExtensionByUrl(ENROLLMENT_PERIOD_EXTENSION);
		if (enrollmentPeriod != null && enrollmentPeriod.getValue() instanceof Period) {
			Period period = (Period) enrollmentPeriod.getValue();
			schoolInfo.setEnrollmentStart(period.getStart());
			schoolInfo.setEnrollmentEnd(period.getEnd());
		}
		return schoolInfo;
	}
}
