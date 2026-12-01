import {HttpErrorResponse, HttpRequest} from '@angular/common/http';
import {inject, Injectable} from '@angular/core';
import {Router} from '@angular/router';
import {AuthAdapter, ErrorToastOptions} from '@cerbeor/sandbox-ui/core';
import {catchError, map, Observable, of} from 'rxjs';
import {AuthService} from '../services/auth.service';
import {TenantContextService} from '../services/tenant-context.service';

/** IIS's auth for the shared library: a cookie session checked by AuthService. */
@Injectable()
export class IisAuthAdapter implements AuthAdapter {
  private readonly auth = inject(AuthService);
  private readonly tenantContext = inject(TenantContextService);
  private readonly router = inject(Router);

  readonly username = this.auth.username;

  ensureSession(): Observable<boolean> {
    return this.auth.ensureLoaded().pipe(
      map(() => this.auth.isAuthenticated()),
      // AuthService already records a failed check as signed out.
      catchError(() => of(false)),
    );
  }

  /** The session cookie only goes to our own API, never to absolute urls. */
  decorateRequest(req: HttpRequest<unknown>): HttpRequest<unknown> {
    return req.url.startsWith('http') ? req : req.clone({withCredentials: true});
  }

  logout(): void {
    this.auth.logout();
  }

  sessionExpired(): void {
    this.tenantContext.clearTenant();
    void this.router.navigate(['/login']);
  }
}

/** Sticky toasts that carry the server's error type and trace id. */
export const IIS_ERROR_TOAST: ErrorToastOptions = {
  sticky: true,
  detail: (error: HttpErrorResponse) => {
    const body = (error.error ?? {}) as {type?: string; traceId?: string};
    return `${body.type ?? error.name} – ${body.traceId ?? 'no-trace'}`;
  },
};
