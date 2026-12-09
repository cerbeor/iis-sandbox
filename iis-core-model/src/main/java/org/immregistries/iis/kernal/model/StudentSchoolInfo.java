package org.immregistries.iis.kernal.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import org.apache.commons.lang3.StringUtils;

import java.io.Serializable;
import java.util.Date;
import java.util.Objects;

/**
 * School information reported with a student's vaccination history: grade level, school year and
 * enrollment period.
 * <p>
 * Only the current values are kept on the student; earlier ones remain in the history of the FHIR
 * Patient resource.
 */
public class StudentSchoolInfo implements Serializable {

	/**
	 * Grade level code, e.g. "KG" or "05". The code system is not settled yet.
	 */
	private String gradeLevel;
	/**
	 * School year, e.g. "2026-2027".
	 */
	private String schoolYear;
	private Date enrollmentStart;
	private Date enrollmentEnd;

	public String getGradeLevel() {
		return gradeLevel;
	}

	public void setGradeLevel(String gradeLevel) {
		this.gradeLevel = gradeLevel;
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
		return StringUtils.isAllBlank(gradeLevel, schoolYear) && enrollmentStart == null && enrollmentEnd == null;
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
		return Objects.equals(gradeLevel, that.gradeLevel)
			&& Objects.equals(schoolYear, that.schoolYear)
			&& Objects.equals(enrollmentStart, that.enrollmentStart)
			&& Objects.equals(enrollmentEnd, that.enrollmentEnd);
	}

	@Override
	public int hashCode() {
		return Objects.hash(gradeLevel, schoolYear, enrollmentStart, enrollmentEnd);
	}

	@Override
	public String toString() {
		return "StudentSchoolInfo{gradeLevel='" + gradeLevel + "', schoolYear='" + schoolYear
			+ "', enrollmentStart=" + enrollmentStart + ", enrollmentEnd=" + enrollmentEnd + '}';
	}
}
