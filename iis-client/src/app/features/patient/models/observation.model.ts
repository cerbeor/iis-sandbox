export interface ObservationReported {
  observationReportedId: string;
  /** As served, e.g. "Observation/7/_history/1". */
  observationId?: string;
  patientReportedId: string;
  valueType: string;
  identifierCode: string;
  identifierLabel?: string;
  valueCode: string;
  valueLabel?: string;
  /** When the observed value held (OBX-14), e.g. the as-of date of a grade. */
  observationDate: string | null;
  /** When the message reporting it was received. */
  reportedDate?: string | null;
  updatedDate?: string | null;
  resultStatus?: string;
  observationReportedExternalId: string;
}
