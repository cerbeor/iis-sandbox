package org.immregistries.iis.kernal.mapping.mappers.fields;

import org.immregistries.iis.kernal.mapping.mappers.fields.r4.StudentSchoolInfoMapperR4;
import org.immregistries.iis.kernal.mapping.mappers.fields.r5.StudentSchoolInfoMapperR5;
import org.immregistries.iis.kernal.model.StudentSchoolInfo;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Date;

import static org.immregistries.iis.kernal.mapping.mappers.fields.StudentSchoolInfoMapper.*;
import static org.junit.jupiter.api.Assertions.*;

class StudentSchoolInfoMapperTest {

	private final StudentSchoolInfoMapperR4 r4 = new StudentSchoolInfoMapperR4();
	private final StudentSchoolInfoMapperR5 r5 = new StudentSchoolInfoMapperR5();

	static Date day(int year, int month, int dayOfMonth) {
		return Date.from(LocalDate.of(year, month, dayOfMonth).atStartOfDay(ZoneId.systemDefault()).toInstant());
	}

	static StudentSchoolInfo fifthGrade() {
		StudentSchoolInfo schoolInfo = new StudentSchoolInfo();
		schoolInfo.setGradeLevel("05");
		schoolInfo.setSchoolYear("2026-2027");
		schoolInfo.setEnrollmentStart(day(2026, 8, 25));
		schoolInfo.setEnrollmentEnd(day(2027, 6, 11));
		return schoolInfo;
	}

	@Test
	void r4ExtensionHoldsEachValueAsASubExtension() {
		org.hl7.fhir.r4.model.Extension extension = r4.fhirObject(fifthGrade());

		assertEquals(STUDENT_SCHOOL_INFO_EXTENSION, extension.getUrl());
		assertEquals("05", extension.getExtensionByUrl(GRADE_LEVEL_EXTENSION).getValue().primitiveValue());
		assertEquals("2026-2027", extension.getExtensionByUrl(SCHOOL_YEAR_EXTENSION).getValue().primitiveValue());
		org.hl7.fhir.r4.model.Period period =
			(org.hl7.fhir.r4.model.Period) extension.getExtensionByUrl(ENROLLMENT_PERIOD_EXTENSION).getValue();
		assertEquals("2026-08-25", period.getStartElement().getValueAsString());
		assertEquals("2027-06-11", period.getEndElement().getValueAsString());
	}

	@Test
	void r4RoundTripKeepsTheSchoolInformation() {
		assertEquals(fifthGrade(), r4.localObject(r4.fhirObject(fifthGrade())));
	}

	@Test
	void r5RoundTripKeepsTheSchoolInformation() {
		org.hl7.fhir.r5.model.Extension extension = r5.fhirObject(fifthGrade());

		assertEquals(STUDENT_SCHOOL_INFO_EXTENSION, extension.getUrl());
		assertEquals(fifthGrade(), r5.localObject(extension));
	}

	@Test
	void onlyTheReportedValuesAreWritten() {
		StudentSchoolInfo gradeOnly = new StudentSchoolInfo();
		gradeOnly.setGradeLevel("KG");

		org.hl7.fhir.r4.model.Extension extension = r4.fhirObject(gradeOnly);

		assertEquals(1, extension.getExtension().size());
		assertEquals(gradeOnly, r4.localObject(extension));
	}

	@Test
	void nothingIsWrittenWithoutSchoolInformation() {
		assertNull(r4.fhirObject(null));
		assertNull(r4.fhirObject(new StudentSchoolInfo()));
		assertNull(r5.fhirObject(new StudentSchoolInfo()));
	}

	@Test
	void aMissingExtensionReadsAsNoSchoolInformation() {
		assertNull(r4.localObject(null));
		assertNull(r5.localObject(null));
	}
}
