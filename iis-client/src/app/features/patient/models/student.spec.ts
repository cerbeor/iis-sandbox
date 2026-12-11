import {IisPatient} from './patient.model';
import {ObservationReported} from './observation.model';
import {enrollmentsOf, gradesOf, isStudent} from './student';

const school = (id: string, year: string | null = null) =>
  ({schoolOrganizationId: `Organization/${id}`, schoolYear: year, enrollmentStart: null, enrollmentEnd: null});
const patient = (schoolInfo: unknown = null) => ({patientId: '1', schoolInfo} as unknown as IisPatient);
const grade = (code: string, asOf: string | null, received?: string) =>
  ({identifierCode: '64990-5', valueCode: code, observationDate: asOf, reportedDate: received} as ObservationReported);

describe('student', () => {
  it("takes a reported record's own school", () => {
    expect(enrollmentsOf(patient(school('5')), [patient(school('9'))], false)).toEqual([school('5')]);
  });

  it("takes a golden record's school from its records, once each", () => {
    const records = [patient(school('5')), patient(school('5')), patient(school('9', '2026-2027')), patient()];

    expect(enrollmentsOf(patient(), records, true)).toEqual([school('5'), school('9', '2026-2027')]);
  });

  it('ignores a blank school', () => {
    expect(enrollmentsOf(patient({schoolOrganizationId: null, schoolYear: null, enrollmentStart: null, enrollmentEnd: null}), [], false))
      .toEqual([]);
  });

  it('lists the grades newest first, by as-of date then by reception', () => {
    const third = grade('3', '2026-10-26T04:00:00Z');
    const second = grade('2', '2025-10-20T04:00:00Z');
    const undated = grade('1', null, '2024-09-01T04:00:00Z');
    const other = {identifierCode: '30963-3', valueCode: 'x', observationDate: '2027-01-01'} as ObservationReported;

    expect(gradesOf([undated, other, third, second])).toEqual([third, second, undated]);
  });

  it('calls a patient a student when a school or a grade was reported', () => {
    expect(isStudent(patient(school('5')), [], false, [])).toBeTrue();
    expect(isStudent(patient(), [], true, [grade('3', null)])).toBeTrue();
    expect(isStudent(patient(), [patient()], true, [])).toBeFalse();
  });
});
