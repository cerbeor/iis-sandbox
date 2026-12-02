import {inject, Injectable} from '@angular/core';
import {HttpClient, HttpParams} from '@angular/common/http';
import {CodeBaseMap, toCodeBaseMap} from '@cerbeor/sandbox-ui/fhir';
import {map, Observable} from 'rxjs';
import {environment} from '../../../../environments/environment';

@Injectable({providedIn: 'root'})
export class CodeMapApiService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/rest/code-maps`;

  /** Every codeset of the codebase, keyed by type then code value. */
  getCodeMaps(): Observable<CodeBaseMap> {
    return this.http.get<unknown>(this.base).pipe(map(toCodeBaseMap));
  }

  searchCodesByTable(tableName: string): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${this.base}/search`, {
      params: new HttpParams().set('tableName', tableName),
    });
  }
}
