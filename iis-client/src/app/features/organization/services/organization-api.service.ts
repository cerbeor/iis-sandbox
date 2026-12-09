import {inject, Injectable} from '@angular/core';
import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {IisOrganization} from '../models/organization.model';
import {IisPatient} from '../../patient/models/patient.model';
import {TenantContextService} from '../../../core/services/tenant-context.service';
import {environment} from '../../../../environments/environment';

@Injectable({providedIn: 'root'})
export class OrganizationApiService {
  private http = inject(HttpClient);
  private tenantContext = inject(TenantContextService);

  private get basePath(): string {
    return `${environment.apiBaseUrl}/rest/tenant/${this.tenantContext.tenantName()}/organization`;
  }

  /** The tenant's FHIR base, for links to the raw resources. */
  fhirBase(): string {
    return `${environment.apiBaseUrl}/fhir/${this.tenantContext.tenantName()}`;
  }

  getOrganizations(): Observable<IisOrganization[]> {
    return this.http.get<IisOrganization[]>(this.basePath);
  }

  getOrganization(organizationId: string): Observable<IisOrganization> {
    return this.http.get<IisOrganization>(`${this.basePath}/${organizationId}`);
  }

  /** The FHIR Organization as stored. */
  getOrganizationFhir(organizationId: string): Observable<unknown> {
    return this.http.get<unknown>(`${this.basePath}/${organizationId}/fhir-resource`);
  }

  /** The versions of the FHIR Organization, as a history Bundle. */
  getOrganizationHistory(organizationId: string): Observable<unknown> {
    return this.http.get<unknown>(`${this.fhirBase()}/Organization/${organizationId}/_history`, {
      params: new HttpParams().set('_format', 'json'),
    });
  }

  /** Reported patients whose managing organization it is. */
  getManagedPatients(organizationId: string): Observable<IisPatient[]> {
    return this.http.get<IisPatient[]>(`${this.basePath}/${organizationId}/managed-patients`);
  }

  /** Reported students of the organization, as their school. */
  getStudents(organizationId: string): Observable<IisPatient[]> {
    return this.http.get<IisPatient[]>(`${this.basePath}/${organizationId}/students`);
  }
}
