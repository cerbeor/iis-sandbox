package org.immregistries.iis.kernal.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import org.apache.commons.lang3.StringUtils;

import java.io.Serializable;
import java.util.Date;
import java.util.Objects;

/**
 * School information reported about a student in a school roster message: the school, school year
 * and enrollment period.
 * <p>
 * The grade is not kept here: it is reported as an observation (OBX, LOINC 64990-5) and stored as
 * a FHIR Observation, like any other OBX.
 * <p>
 * Only the current values are kept on the student; earlier ones remain in the history of the FHIR
 * Patient resource.
 */
public class StudentSchoolInfo implements Serializable {

	/**
	 * Reference to the FHIR Organization of the school, e.g. "Organization/123", from MSH-22.
	 */
	private String schoolOrganizationId;
	/**
	 * School year, e.g. "2026-2027". Not carried by the roster profile yet (OQ-8).
	 */
	private String schoolYear;
	/**
	 * Enrollment period. Not carried by the roster profile yet (OQ-8).
	 */
	private Date enrollmentStart;
	private Date enrollmentEnd;

	public String getSchoolOrganizationId() {
		return schoolOrganizationId;
	}

	public void setSchoolOrganizationId(String schoolOrganizationId) {
		this.schoolOrganizationId = schoolOrganizationId;
	}

	public String getSchoolYear() {
		return schoolYear;
	}

	public void setSchoolYear(String schoolYear) {
		this.schoolYear = schoolYear;
	}

	public Date getEnrollmentStart() {
		return enrollmentStart;
	}

	public void setEnrollmentStart(Date enrollmentStart) {
		this.enrollmentStart = enrollmentStart;
	}

	public Date getEnrollmentEnd() {
		return enrollmentEnd;
	}

	public void setEnrollmentEnd(Date enrollmentEnd) {
		this.enrollmentEnd = enrollmentEnd;
	}

	/**
	 * @return true when no school information was reported at all
	 */
	@JsonIgnore
	public boolean isBlank() {
		return StringUtils.isAllBlank(schoolOrganizationId, schoolYear) && enrollmentStart == null && enrollmentEnd == null;
	}

	@Override
	public boolean equals(Object o) {
		if (this == o) {
			return true;
		}
		if (!(o instanceof StudentSchoolInfo)) {
			return false;
		}
		StudentSchoolInfo that = (StudentSchoolInfo) o;
		return Objects.equals(schoolOrganizationId, that.schoolOrganizationId)
			&& Objects.equals(schoolYear, that.schoolYear)
			&& Objects.equals(enrollmentStart, that.enrollmentStart)
			&& Objects.equals(enrollmentEnd, that.enrollmentEnd);
	}

	@Override
	public int hashCode() {
		return Objects.hash(schoolOrganizationId, schoolYear, enrollmentStart, enrollmentEnd);
	}

	@Override
	public String toString() {
		return "StudentSchoolInfo{schoolOrganizationId='" + schoolOrganizationId + "', schoolYear='" + schoolYear
			+ "', enrollmentStart=" + enrollmentStart + ", enrollmentEnd=" + enrollmentEnd + '}';
	}
}
