import {computed, inject, Injectable, signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Router} from '@angular/router';
import {map, Observable, of, tap} from 'rxjs';
import {AuthInfo} from '../models/auth.model';
import {environment} from '../../../environments/environment';
import {TenantContextService} from './tenant-context.service';
import {TenantApiService} from '../../features/tenant/services/tenant-api.service';

/**
 * The page to open after logging in, from the guard's `redirectTo`: only a
 * path inside the app (not another site, not the login page itself).
 */
export function safeRedirect(redirectTo: string | null | undefined): string | null {
  if (!redirectTo || !redirectTo.startsWith('/') || redirectTo.startsWith('//') || redirectTo.startsWith('/\\')) {
    return null;
  }
  return redirectTo === '/login' || redirectTo.startsWith('/login?') || redirectTo.startsWith('/login/') ? null : redirectTo;
}

@Injectable({providedIn: 'root'})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private tenantContext = inject(TenantContextService);
  private tenantApi = inject(TenantApiService);

  private _auth = signal<AuthInfo | null>(null);
  private _loaded = signal(false);
  private _loading = signal(false);
  private _error = signal<string | null>(null);
  private _authCheck$: Observable<AuthInfo> | null = null;

  readonly auth = this._auth.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly isAuthenticated = computed(() => {
    const auth = this._auth();
    return auth?.authenticated === true && auth?.name !== 'anonymousUser';
  });
  readonly username = computed(() => {
    const name = this._auth()?.name;
    return name === 'anonymousUser' ? '' : (name ?? '');
  });
  /**
   * Authorities arrive ROLE_ prefixed, which is the Spring Security convention the
   * UserRole enum keeps in sync. Used only to decide what to render: the real check is
   * the /rest/admin/** matcher on the server, which answers 403 regardless.
   */
  readonly isAdmin = computed(
    () => this.isAuthenticated() && (this._auth()?.authorities ?? []).some((a) => a.authority === 'ROLE_ADMIN'),
  );

  ensureLoaded(): Observable<void> {
    if (this._loaded()) {
      return of(undefined);
    }
    if (!this._authCheck$) {
      this._authCheck$ = this.http.get<AuthInfo>(`${environment.apiBaseUrl}/rest/authentication`).pipe(
        tap({
          next: (auth) => {
            this._auth.set(auth);
            this._loaded.set(true);
            this._authCheck$ = null;
          },
          error: () => {
            this._auth.set(null);
            this._loaded.set(true);
            this._authCheck$ = null;
          },
        }),
      );
    }
    return this._authCheck$.pipe(map(() => undefined));
  }

  /**
   * Asks the API about the current session without touching the cached state.
   * Skipped until the first check has finished, which `ensureLoaded` does.
   */
  probeSession(): Observable<void> {
    if (!this._loaded()) {
      return of(undefined);
    }
    return this.http.get<AuthInfo>(`${environment.apiBaseUrl}/rest/authentication`).pipe(map(() => undefined));
  }

  checkAuth(onSuccess?: () => void): void {
    this._loading.set(true);
    this._authCheck$ = null;
    this._loaded.set(false);
    this.http.get<AuthInfo>(`${environment.apiBaseUrl}/rest/authentication`).subscribe({
      next: (auth) => {
        console.info("auth", auth)
        this._auth.set(auth);
        this._loaded.set(true);
        this._loading.set(false);
        onSuccess?.();
      },
      error: () => {
        this._auth.set(null);
        this._loaded.set(true);
        this._loading.set(false);
      },
    });
  }

  /**
   * Logs in, then opens `redirectTo` (where the auth guard stopped the user)
   * when it is a safe in-app path, else the tenant's dashboard or /dashboard.
   */
  loginWithForm(userId: string, password: string, tenantName?: string, redirectTo?: string | null): void {
    this._loading.set(true);
    this._error.set(null);

    const body = new URLSearchParams();
    body.set('USERID', userId);
    body.set('PASSWORD', password);
    if (tenantName) {
      body.set('TENANTID', tenantName);
    }

    this.http
      .post(`${environment.apiBaseUrl}/login`, body.toString(), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Requested-With': 'XMLHttpRequest',
        },
        responseType: 'text',
        withCredentials: true,
      })
      .subscribe({
        next: () => {
          this.checkAuth(() => {
            if (this.isAuthenticated()) {
              const target = safeRedirect(redirectTo);
              if (target) {
                void this.router.navigateByUrl(target);
              } else {
                this.resolveLoginTenant(tenantName);
              }
            } else {
              this._error.set('Invalid credentials');
            }
          });
        },
        error: () => {
          this._error.set('Invalid credentials');
          this._loading.set(false);
        },
      });
  }

  private resolveLoginTenant(tenantName?: string): void {
    if (!tenantName) {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.tenantApi.getTenants().subscribe({
      next: (tenants) => {
        const match = tenants.find(t => t.organizationName === tenantName);
        if (match) {
          // this.tenantContext.setTenant(match);
          this.router.navigate([`/t/${tenantName}/dashboard`]);
        } else {
          this.router.navigate(['/dashboard']);
        }
      },
      error: () => this.router.navigate(['/dashboard']),
    });
  }

  getGitHubLoginUrl(): string {
    return `${environment.apiBaseUrl}/oauth2/authorization/github`;
  }

  logout(): void {
    this.http
      .post(`${environment.apiBaseUrl}/logout`, null, {withCredentials: true, responseType: 'text'})
      .subscribe({
        next: () => {
          this._auth.set(null);
          this.tenantContext.clearTenant();
          this.router.navigate(['/login']);
        },
        error: () => {
          this._auth.set(null);
          this.tenantContext.clearTenant();
          this.router.navigate(['/login']);
        },
      });
  }
}
