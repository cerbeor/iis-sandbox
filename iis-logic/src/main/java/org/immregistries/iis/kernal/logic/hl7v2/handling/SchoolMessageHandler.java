package org.immregistries.iis.kernal.logic.hl7v2.handling;

import org.immregistries.iis.kernal.enums.ProcessingFlavor;
import org.immregistries.iis.kernal.model.IisStudent;
import org.immregistries.iis.kernal.model.PatientReported;
import org.immregistries.iis.kernal.model.StudentReported;
import org.immregistries.iis.kernal.model.StudentSchoolInfo;
import org.immregistries.iis.kernal.model.ack.IisReportable;
import org.immregistries.smm.tester.manager.HL7Reader;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Set;

/**
 * Processes school messages: VXUs reporting a student's vaccination history along with school
 * information (grade level, school year, enrollment period).
 * <p>
 * Everything else is the classic VXU processing: the patient is read as a {@link StudentReported},
 * and the school information is read after PID, PD1 and NK1, before the patient is validated and
 * saved. V2MessageHandlerSelector sends a message here when {@link #isSchoolMessage} says so.
 * <p>
 * Detecting, reading and validating the school information are placeholders until the message
 * specification is settled.
 */
@Service
public class SchoolMessageHandler extends V2IncomingMessageHandler {

	/**
	 * TODO detect school messages once their specification is settled (MSH-21 profile, a
	 * dedicated segment...). Must leave the reader where it found it.
	 *
	 * @return false for now: every message goes to the classic handler
	 */
	public boolean isSchoolMessage(HL7Reader reader) {
		return false;
	}

	@Override
	protected PatientReported newPatientReported() {
		return new StudentReported();
	}

	@Override
	protected void processAdditionalPatientData(HL7Reader reader, PatientReported patientReported, List<IisReportable> iisReportableList, Set<ProcessingFlavor> processingFlavorSet, boolean strictDate) {
		super.processAdditionalPatientData(reader, patientReported, iisReportableList, processingFlavorSet, strictDate);
		IisStudent student = (IisStudent) patientReported;
		processStudentSchoolInfo(reader, student, iisReportableList, strictDate);
		reader.resetPostion();
		validateStudentSchoolInfo(student, iisReportableList, processingFlavorSet);
	}

	/**
	 * TODO read the grade level, school year and enrollment period from the segments the
	 * specification will define, into a {@link StudentSchoolInfo} set on the student. Parsing
	 * problems go to iisReportableList, as for the other segments. The caller resets the reader
	 * afterwards.
	 */
	public void processStudentSchoolInfo(HL7Reader reader, IisStudent student, List<IisReportable> iisReportableList, boolean strictDate) {
	}

	/**
	 * TODO check the school information (known grade level code, school year format, enrollment
	 * start before end...), reporting problems to iisReportableList. Errors reject the message like
	 * any patient error.
	 */
	public void validateStudentSchoolInfo(IisStudent student, List<IisReportable> iisReportableList, Set<ProcessingFlavor> processingFlavorSet) {
	}
}
