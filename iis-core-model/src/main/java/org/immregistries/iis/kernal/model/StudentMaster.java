package org.immregistries.iis.kernal.model;

/**
 * A student's golden record: a {@link PatientMaster} with school information.
 * <p>
 * MDM creates the golden Patient from the first report it links, so the school information here
 * may lag behind later reports until a survivorship rule copies it over.
 */
public class StudentMaster extends PatientMaster implements IisStudent {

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
