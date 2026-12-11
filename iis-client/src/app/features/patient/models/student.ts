import {IisPatient, StudentSchoolInfo} from './patient.model';
import {ObservationReported} from './observation.model';

/** LOINC "Grade in school, if applicable": the grade of a school roster message (OBX-3). */
export const GRADE_LOINC = '64990-5';

/** PID-3 identifier type of a student id assigned by the state or district (the roster profile's "PI"). */
export const STUDENT_ID_TYPE = 'PI';

/**
 * Where a patient is enrolled. A golden record carries no school of its own:
 * MDM does not merge it, so its records' are used, once each.
 */
export function enrollmentsOf(patient: IisPatient, records: IisPatient[], isGolden: boolean): StudentSchoolInfo[] {
  const candidates = isGolden ? records.map((r) => r.schoolInfo) : [patient.schoolInfo];
  const seen = new Set<string>();
  return candidates.filter((info): info is StudentSchoolInfo => {
    if (!info || !(info.schoolOrganizationId || info.schoolYear || info.enrollmentStart || info.enrollmentEnd)) {
      return false;
    }
    const key = JSON.stringify([info.schoolOrganizationId, info.schoolYear, info.enrollmentStart, info.enrollmentEnd]);
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

/** The grade observations, the most recent (by as-of date, else by reception) first. */
export function gradesOf(observations: ObservationReported[]): ObservationReported[] {
  const time = (o: ObservationReported) => new Date(o.observationDate ?? o.reportedDate ?? 0).getTime();
  return observations.filter((o) => o.identifierCode === GRADE_LOINC).sort((a, b) => time(b) - time(a));
}

/** Whether there is anything a school roster message reported about the patient. */
export function isStudent(patient: IisPatient, records: IisPatient[], isGolden: boolean, observations: ObservationReported[]): boolean {
  return enrollmentsOf(patient, records, isGolden).length > 0 || gradesOf(observations).length > 0;
}
