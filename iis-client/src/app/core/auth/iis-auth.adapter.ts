import {HttpErrorResponse, HttpRequest} from '@angular/common/http';
import {inject, Injectable} from '@angular/core';
import {Router} from '@angular/router';
import {AuthAdapter, ErrorToastOptions} from '@cerbeor/sandbox-ui/core';
import {catchError, finalize, map, Observable, of} from 'rxjs';
import {AuthService, safeRedirect} from '../services/auth.service';
import {TenantContextService} from '../services/tenant-context.service';

/** IIS's auth for the shared library: a cookie session checked by AuthService. */
@Injectable()
export class IisAuthAdapter implements AuthAdapter {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly tenantContext = inject(TenantContextService);

  readonly username = this.auth.username;

  /** Set while a rejected request has the session checked, so that several at once check it once. */
  private checking = false;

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

  /** Logging in and out report their own failures. */
  isForeignAuthFailure(req: HttpRequest<unknown>): boolean {
    const path = req.url.split('?')[0];
    return path.endsWith('/login') || path.endsWith('/logout');
  }

  /**
   * A 401 or 403: asks the server whether the session really ended. If so,
   * back to the login page, which brings the user back here once signed in
   * again. If not, the user may just not open this page (another user's
   * tenant, say), so they go to their dashboard; the error toast says why.
   */
  sessionExpired(): void {
    if (this.checking || isLoginUrl(this.router.url)) {
      return;
    }
    this.checking = true;
    this.auth.probeSession().pipe(
      catchError(() => of(false)),
      finalize(() => (this.checking = false)),
    ).subscribe((signedIn) => {
      if (signedIn) {
        this.tenantContext.clearTenant();
        void this.router.navigate(['/dashboard']);
        return;
      }
      this.auth.markSignedOut();
      const redirectTo = safeRedirect(this.router.url);
      void this.router.navigate(['/login'], redirectTo ? {queryParams: {redirectTo}} : {});
    });
  }
}

function isLoginUrl(url: string): boolean {
  return url === '/login' || url.startsWith('/login?') || url.startsWith('/login/');
}

/** Sticky toasts that carry the server's error type and trace id. */
export const IIS_ERROR_TOAST: ErrorToastOptions = {
  sticky: true,
  detail: (error: HttpErrorResponse) => {
    const body = (error.error ?? {}) as {type?: string; traceId?: string};
    return `${body.type ?? error.name} – ${body.traceId ?? 'no-trace'}`;
  },
};
