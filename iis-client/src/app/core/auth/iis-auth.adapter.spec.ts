import {HttpErrorResponse, HttpRequest} from '@angular/common/http';
import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {Router} from '@angular/router';
import {firstValueFrom, of, throwError} from 'rxjs';
import {AuthService} from '../services/auth.service';
import {TenantContextService} from '../services/tenant-context.service';
import {IIS_ERROR_TOAST, IisAuthAdapter} from './iis-auth.adapter';

function setup(auth: Partial<Record<keyof AuthService, unknown>> = {}) {
  const authService = {
    ensureLoaded: () => of(undefined),
    isAuthenticated: signal(true),
    username: signal('tester'),
    logout: jasmine.createSpy('logout'),
    ...auth,
  };
  const router = jasmine.createSpyObj<Router>('Router', ['navigate']);
  router.navigate.and.resolveTo(true);
  TestBed.configureTestingModule({
    providers: [
      IisAuthAdapter,
      {provide: AuthService, useValue: authService},
      {provide: Router, useValue: router},
    ],
  });
  const tenantContext = TestBed.inject(TenantContextService);
  return {adapter: TestBed.inject(IisAuthAdapter), authService, router, tenantContext};
}

describe('IisAuthAdapter', () => {
  it('reports the session AuthService resolved', async () => {
    const {adapter} = setup({isAuthenticated: signal(false)});

    expect(await firstValueFrom(adapter.ensureSession())).toBeFalse();
  });

  it('treats a failed session check as signed out', async () => {
    const {adapter} = setup({ensureLoaded: () => throwError(() => new Error('offline'))});

    expect(await firstValueFrom(adapter.ensureSession())).toBeFalse();
  });

  it('sends the session cookie to our own API only', () => {
    const {adapter} = setup();

    expect(adapter.decorateRequest(new HttpRequest('GET', '/iis/rest/tenant')).withCredentials).toBeTrue();
    expect(adapter.decorateRequest(new HttpRequest('GET', 'https://example.org/fhir')).withCredentials).toBeFalse();
  });

  it('clears the tenant and goes to the login page when the session ends', () => {
    const {adapter, router, tenantContext} = setup();
    tenantContext.setTenant({orgId: 1, organizationName: 'acme'});

    adapter.sessionExpired();

    expect(tenantContext.hasTenant()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('exposes the username and logs out through AuthService', () => {
    const {adapter, authService} = setup();

    adapter.logout();

    expect(adapter.username()).toBe('tester');
    expect(authService.logout).toHaveBeenCalled();
  });
});

describe('IIS_ERROR_TOAST', () => {
  it('is sticky and shows the error type and trace id', () => {
    const error = new HttpErrorResponse({status: 500, error: {type: 'ValidationError', traceId: 'abc-123'}});

    expect(IIS_ERROR_TOAST.sticky).toBeTrue();
    expect(IIS_ERROR_TOAST.detail!(error, new HttpRequest('GET', '/iis'))).toBe('ValidationError – abc-123');
  });

  it('falls back to the error name and "no-trace"', () => {
    const error = new HttpErrorResponse({status: 502});

    expect(IIS_ERROR_TOAST.detail!(error, new HttpRequest('GET', '/iis'))).toBe('HttpErrorResponse – no-trace');
  });
});
