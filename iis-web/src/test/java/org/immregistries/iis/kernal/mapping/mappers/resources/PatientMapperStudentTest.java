package org.immregistries.iis.kernal.mapping.mappers.resources;

import org.immregistries.iis.kernal.mapping.mappers.fields.StudentSchoolInfoMapper;
import org.immregistries.iis.kernal.mapping.mappers.fields.r4.*;
import org.immregistries.iis.kernal.mapping.mappers.fields.r5.*;
import org.immregistries.iis.kernal.mapping.mappers.resources.r4.PatientMapperR4;
import org.immregistries.iis.kernal.mapping.mappers.resources.r5.PatientMapperR5;
import org.immregistries.iis.kernal.model.*;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Date;

import static org.immregistries.iis.kernal.mapping.requesters.FhirSaveRequester.GOLDEN_RECORD;
import static org.immregistries.iis.kernal.mapping.requesters.FhirSaveRequester.GOLDEN_SYSTEM_TAG;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.util.ReflectionTestUtils.setField;

/**
 * How the R4 and R5 Patient mappers tell students from other patients: the "iisStudent" profile
 * picks the student classes, and the school information travels in the "studentSchoolInfo"
 * extension.
 */
class PatientMapperStudentTest {

	private static Date day(int year, int month, int dayOfMonth) {
		return Date.from(LocalDate.of(year, month, dayOfMonth).atStartOfDay(ZoneId.systemDefault()).toInstant());
	}

	private static StudentSchoolInfo enrolledAtSchool123() {
		StudentSchoolInfo schoolInfo = new StudentSchoolInfo();
		schoolInfo.setSchoolOrganizationId("Organization/123");
		schoolInfo.setSchoolYear("2026-2027");
		schoolInfo.setEnrollmentStart(day(2026, 8, 25));
		schoolInfo.setEnrollmentEnd(day(2027, 6, 11));
		return schoolInfo;
	}

	private static <P extends IisPatient> P named(P patient) {
		patient.setPatientId("42");
		patient.setBirthDate(day(2016, 3, 14));
		return patient;
	}

	private static StudentReported student(StudentSchoolInfo schoolInfo) {
		StudentReported student = named(new StudentReported());
		student.setSchoolInfo(schoolInfo);
		return student;
	}

	@Nested
	class R4 {
		private final PatientMapperR4 mapper = new PatientMapperR4();

		R4() {
			setField(mapper, "modelAddressMapper", new ModelAddressMapperR4());
			setField(mapper, "modelNameMapper", new ModelNameMapperR4());
			setField(mapper, "modelPhoneMapper", new ModelPhoneMapperR4());
			setField(mapper, "businessIdentifierMapper", new BusinessIdentifierMapperR4());
			setField(mapper, "studentSchoolInfoMapper", new StudentSchoolInfoMapperR4());
		}

		private org.hl7.fhir.r4.model.Patient golden(org.hl7.fhir.r4.model.Patient patient) {
			patient.getMeta().addTag(GOLDEN_SYSTEM_TAG, GOLDEN_RECORD, null);
			return patient;
		}

		@Test
		void aStudentIsMarkedWithTheProfileAndCarriesItsSchoolInformation() {
			org.hl7.fhir.r4.model.Patient patient = mapper.fhirObject(student(enrolledAtSchool123()));

			assertTrue(patient.getMeta().hasProfile(PatientMapper.STUDENT_PROFILE));
			assertTrue(mapper.isStudent(patient));
			assertNotNull(patient.getExtensionByUrl(StudentSchoolInfoMapper.STUDENT_SCHOOL_INFO_EXTENSION));
		}

		@Test
		void aStudentReadsBackAsAStudentReportedWithItsSchoolInformation() {
			PatientReported reported = mapper.localObjectReported(mapper.fhirObject(student(enrolledAtSchool123())));

			StudentReported student = assertInstanceOf(StudentReported.class, reported);
			assertEquals(enrolledAtSchool123(), student.getSchoolInfo());
			assertEquals("42", student.getPatientId());
		}

		@Test
		void aStudentWithoutSchoolInformationIsStillAStudent() {
			org.hl7.fhir.r4.model.Patient patient = mapper.fhirObject(student(null));

			assertTrue(mapper.isStudent(patient));
			assertNull(patient.getExtensionByUrl(StudentSchoolInfoMapper.STUDENT_SCHOOL_INFO_EXTENSION));
			StudentReported student = assertInstanceOf(StudentReported.class, mapper.localObjectReported(patient));
			assertNull(student.getSchoolInfo());
		}

		@Test
		void aPlainPatientStaysPlain() {
			org.hl7.fhir.r4.model.Patient patient = mapper.fhirObject(named(new PatientReported()));

			assertFalse(patient.getMeta().hasProfile(PatientMapper.STUDENT_PROFILE));
			assertFalse(mapper.isStudent(patient));
			assertFalse(mapper.localObjectReported(patient) instanceof IisStudent);
			assertFalse(mapper.localObject(patient) instanceof IisStudent);
		}

		@Test
		void aStudentGoldenRecordReadsBackAsAStudentMaster() {
			org.hl7.fhir.r4.model.Patient patient = golden(mapper.fhirObject(student(enrolledAtSchool123())));

			StudentMaster master = assertInstanceOf(StudentMaster.class, mapper.localObjectMaster(patient));
			assertEquals(enrolledAtSchool123(), master.getSchoolInfo());
			assertNull(mapper.localObjectReported(patient), "a golden record is not a report");
		}

		@Test
		void theGenericReadKeepsTheSchoolInformation() {
			org.hl7.fhir.r4.model.Patient patient = mapper.fhirObject(student(enrolledAtSchool123()));

			StudentReported reported = assertInstanceOf(StudentReported.class, mapper.localObject(patient));
			assertEquals(enrolledAtSchool123(), reported.getSchoolInfo());
			StudentMaster master = assertInstanceOf(StudentMaster.class, mapper.localObject(golden(patient)));
			assertEquals(enrolledAtSchool123(), master.getSchoolInfo());
		}
	}

	@Nested
	class R5 {
		private final PatientMapperR5 mapper = new PatientMapperR5();

		R5() {
			setField(mapper, "modelAddressMapper", new ModelAddressMapperR5());
			setField(mapper, "modelNameMapper", new ModelNameMapperR5());
			setField(mapper, "modelPhoneMapper", new ModelPhoneMapperR5());
			setField(mapper, "businessIdentifierMapper", new BusinessIdentifierMapperR5());
			setField(mapper, "studentSchoolInfoMapper", new StudentSchoolInfoMapperR5());
		}

		@Test
		void aStudentRoundTripsWithItsProfileAndSchoolInformation() {
			org.hl7.fhir.r5.model.Patient patient = mapper.fhirObject(student(enrolledAtSchool123()));

			assertTrue(patient.getMeta().hasProfile(PatientMapper.STUDENT_PROFILE));
			assertNotNull(patient.getExtensionByUrl(StudentSchoolInfoMapper.STUDENT_SCHOOL_INFO_EXTENSION));
			StudentReported student = assertInstanceOf(StudentReported.class, mapper.localObjectReported(patient));
			assertEquals(enrolledAtSchool123(), student.getSchoolInfo());
		}

		@Test
		void aStudentGoldenRecordReadsBackAsAStudentMaster() {
			org.hl7.fhir.r5.model.Patient patient = mapper.fhirObject(student(enrolledAtSchool123()));
			patient.getMeta().addTag(GOLDEN_SYSTEM_TAG, GOLDEN_RECORD, null);

			StudentMaster master = assertInstanceOf(StudentMaster.class, mapper.localObjectMaster(patient));
			assertEquals(enrolledAtSchool123(), master.getSchoolInfo());
		}

		@Test
		void aPlainPatientStaysPlain() {
			org.hl7.fhir.r5.model.Patient patient = mapper.fhirObject(named(new PatientReported()));

			assertFalse(mapper.isStudent(patient));
			assertFalse(mapper.localObjectReported(patient) instanceof IisStudent);
		}
	}
}
