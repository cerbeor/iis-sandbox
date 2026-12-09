package org.immregistries.iis.kernal.model;

import java.io.Serializable;

/**
 * A student's report: a {@link PatientReported} with school information.
 */
public class StudentReported extends PatientReported implements IisStudent, Serializable {

	private StudentSchoolInfo schoolInfo;

	@Override
	public StudentSchoolInfo getSchoolInfo() {
		return schoolInfo;
	}

	@Override
	public void setSchoolInfo(StudentSchoolInfo schoolInfo) {
		this.schoolInfo = schoolInfo;
	}
}
