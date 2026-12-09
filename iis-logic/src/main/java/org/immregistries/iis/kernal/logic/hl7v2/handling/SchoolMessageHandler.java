package org.immregistries.iis.kernal.logic.hl7v2.handling;

import org.hl7.fhir.instance.model.api.IAnyResource;
import org.immregistries.iis.kernal.enums.ProcessingFlavor;
import org.immregistries.iis.kernal.model.IisStudent;
import org.immregistries.iis.kernal.model.PatientReported;
import org.immregistries.iis.kernal.model.StudentReported;
import org.immregistries.iis.kernal.model.StudentSchoolInfo;
import org.immregistries.iis.kernal.model.ack.IisReportable;
import org.immregistries.iis.kernal.persisted.entities.Tenant;
import org.immregistries.smm.tester.manager.HL7Reader;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Set;

/**
 * Processes school roster messages: VXUs reporting a student's vaccination history along with
 * school information.
 * <p>
 * Everything else is the classic VXU processing: the patient is read as a {@link StudentReported},
 * and the school information is read after PID, PD1 and NK1, before the patient is validated and
 * saved. The grade is an OBX (LOINC 64990-5) and is stored as an Observation by the classic
 * processing, in the ORC/RXA group of a roster-only VXU (CVX 998) or of a vaccination.
 * <p>
 * V2MessageHandlerSelector sends a message here when {@link #isSchoolMessage} says so.
 */
@Service
public class SchoolMessageHandler extends V2IncomingMessageHandler {

	@Autowired
	private V2OrganizationService<? extends IAnyResource, HL7Reader> v2OrganizationService;

	/**
	 * The roster profile does not yet say how to recognise a school message (OQ-1: no MSH-21
	 * profile identifier), so for now it is the tenant's choice, with the {@link ProcessingFlavor#SCHOOL}
	 * flavor: every VXU of such a tenant is a school message.
	 */
	public boolean isSchoolMessage(Tenant tenant) {
		return tenant.getProcessingFlavorSet().contains(ProcessingFlavor.SCHOOL);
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
	 * Reads the school information into a {@link StudentSchoolInfo} set on the student: the school
	 * from MSH-22, as a reference to its Organization. The school year and enrollment period have no
	 * place in the roster profile yet (OQ-8). The caller resets the reader afterwards.
	 */
	public void processStudentSchoolInfo(HL7Reader reader, IisStudent student, List<IisReportable> iisReportableList, boolean strictDate) {
		StudentSchoolInfo schoolInfo = new StudentSchoolInfo();
		if (reader.advanceToSegment(MSH)) {
			IAnyResource school = v2OrganizationService.processSchoolOrganization(reader);
			if (school != null) {
				schoolInfo.setSchoolOrganizationId("Organization/" + school.getIdElement().getIdPart());
			}
		}
		if (!schoolInfo.isBlank()) {
			student.setSchoolInfo(schoolInfo);
		}
	}

	/**
	 * TODO check the school information once the profile settles it (school known, school year
	 * format, enrollment start before end...), reporting problems to iisReportableList. Errors
	 * reject the message like any patient error.
	 */
	public void validateStudentSchoolInfo(IisStudent student, List<IisReportable> iisReportableList, Set<ProcessingFlavor> processingFlavorSet) {
	}
}
