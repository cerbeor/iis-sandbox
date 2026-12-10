import {DataRow} from '@cerbeor/sandbox-ui/ui';

/** The parts of a FHIR history Bundle (`_history`) the history views read. */
export interface FhirHistoryBundle {
  entry?: {
    resource?: {meta?: {versionId?: string; lastUpdated?: string; source?: string}};
    request?: {method?: string};
  }[];
}

/** One version of a resource, as a history table shows it. */
export interface FhirVersionRow extends DataRow {
  versionId: string;
  lastUpdated: string;
  operation: string;
  source: string;
  resource: unknown;
}

const OPERATIONS: Record<string, string> = {POST: 'Create', PUT: 'Update', PATCH: 'Patch', DELETE: 'Delete'};

/** The versions of a history Bundle, newest first, as the server lists them. */
export function fhirVersionRows(bundle: FhirHistoryBundle | null | undefined): FhirVersionRow[] {
  return (bundle?.entry ?? []).map((entry, index) => {
    const method = entry.request?.method ?? '';
    return {
      id: index,
      versionId: entry.resource?.meta?.versionId ?? '',
      lastUpdated: entry.resource?.meta?.lastUpdated ?? '',
      operation: OPERATIONS[method] ?? method,
      source: entry.resource?.meta?.source ?? '',
      resource: entry.resource ?? null,
    };
  });
}
