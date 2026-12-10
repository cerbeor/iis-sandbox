import {DataColumn, DataRow} from '@cerbeor/sandbox-ui/ui';
import {IisPatient} from './patient.model';

/** A patient flattened to the values a patient table shows, sorts and searches. */
export interface PatientRow<P extends IisPatient = IisPatient> extends DataRow {
  patientId: string;
  lastName: string;
  firstName: string;
  /** As served (ISO), so that it sorts by date; tables format it. */
  birthDate: string;
  sex: string;
  patient: P;
}

export const PATIENT_COLUMNS: DataColumn[] = [
  {field: 'patientId', header: 'ID', mono: true, width: '7rem'},
  {field: 'lastName', header: 'Last Name'},
  {field: 'firstName', header: 'First Name'},
  {field: 'birthDate', header: 'DOB'},
  {field: 'sex', header: 'Sex', width: '6rem'},
];

export const PATIENT_SEARCH_FIELDS = ['patientId', 'lastName', 'firstName', 'sex'];

export function patientRows<P extends IisPatient>(patients: P[]): PatientRow<P>[] {
  return patients.map((patient, index) => ({
    id: index,
    patientId: patient.patientId,
    lastName: patient.patientNames?.[0]?.nameLast ?? '',
    firstName: patient.patientNames?.[0]?.nameFirst ?? '',
    birthDate: patient.birthDate ?? '',
    sex: patient.sex ?? '',
    patient,
  }));
}
