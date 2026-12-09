package org.immregistries.iis.kernal.model;

/**
 * A patient reported as a student: their vaccination history comes with school information.
 * <p>
 * Implemented by {@link StudentReported} and {@link StudentMaster}, which extend
 * {@link PatientReported} and {@link PatientMaster}: a student goes through the same VXU
 * processing, FHIR storage and MDM matching as any patient.
 */
public interface IisStudent {

	/**
	 * @return the school information, or null when none was reported
	 */
	StudentSchoolInfo getSchoolInfo();

	void setSchoolInfo(StudentSchoolInfo schoolInfo);
}
