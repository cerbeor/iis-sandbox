import {HttpErrorResponse, HttpRequest} from '@angular/common/http';
import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {Router} from '@angular/router';
import {firstValueFrom, of, Subject, throwError} from 'rxjs';
import {AuthService} from '../services/auth.service';
import {TenantContextService} from '../services/tenant-context.service';
import {IIS_ERROR_TOAST, IisAuthAdapter} from './iis-auth.adapter';

function setup(auth: Partial<Record<keyof AuthService, unknown>> = {}) {
  const authService = {
    ensureLoaded: () => of(undefined),
    isAuthenticated: signal(true),
    username: signal('tester'),
    logout: jasmine.createSpy('logout'),
    markSignedOut: jasmine.createSpy('markSignedOut'),
    probeSession: jasmine.createSpy('probeSession').and.returnValue(of(false)),
    ...auth,
  };
  const router = jasmine.createSpyObj<Router>('Router', ['navigate'], {url: '/dashboard'});
  router.navigate.and.resolveTo(true);
  const tenantContext = jasmine.createSpyObj<TenantContextService>('TenantContextService', ['clearTenant']);
  TestBed.configureTestingModule({
    providers: [
      IisAuthAdapter,
      {provide: TenantContextService, useValue: tenantContext},
      {provide: AuthService, useValue: authService},
      {provide: Router, useValue: router},
    ],
  });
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

  function at(router: jasmine.SpyObj<Router>, url: string) {
    (Object.getOwnPropertyDescriptor(router, 'url')!.get as jasmine.Spy).and.returnValue(url);
  }

  it('forgets an ended session and sends the user to log in again, then back where they were', () => {
    const {adapter, authService, router} = setup();
    (Object.getOwnPropertyDescriptor(router, 'url')!.get as jasmine.Spy).and.returnValue('/t/acme/patients?search=ada');

    adapter.sessionExpired();

    expect(authService.markSignedOut).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {queryParams: {redirectTo: '/t/acme/patients?search=ada'}});
  });

  it("sends a user still signed in to their dashboard: they may not open this page", () => {
    const {adapter, authService, router, tenantContext} = setup({probeSession: () => of(true)});
    at(router, '/t/someone-else/patients');

    adapter.sessionExpired();

    expect(authService.markSignedOut).not.toHaveBeenCalled();
    expect(tenantContext.clearTenant).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/dashboard']);
  });

  it('counts a failed session check as an ended session', () => {
    const {adapter, authService, router} = setup({probeSession: () => throwError(() => new Error('offline'))});
    at(router, '/t/acme/patients');

    adapter.sessionExpired();

    expect(authService.markSignedOut).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {queryParams: {redirectTo: '/t/acme/patients'}});
  });

  it('checks the session once for requests rejected together', () => {
    const answer = new Subject<boolean>();
    const probeSession = jasmine.createSpy('probeSession').and.returnValue(answer);
    const {adapter, router} = setup({probeSession});

    adapter.sessionExpired();
    adapter.sessionExpired();
    answer.next(true);
    answer.complete();
    adapter.sessionExpired();

    expect(probeSession).toHaveBeenCalledTimes(2);
    expect(router.navigate).toHaveBeenCalledTimes(1);
  });

  it('leaves the login page to report its own failures', () => {
    const {adapter, authService, router} = setup();
    at(router, '/login?redirectTo=%2Fdashboard');

    adapter.sessionExpired();

    expect(authService.probeSession).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('does not take a failed login or logout for an ended session', () => {
    const {adapter} = setup();

    expect(adapter.isForeignAuthFailure(new HttpRequest('POST', '/iis/login', null))).toBeTrue();
    expect(adapter.isForeignAuthFailure(new HttpRequest('POST', '/iis/logout', null))).toBeTrue();
    expect(adapter.isForeignAuthFailure(new HttpRequest('GET', '/iis/rest/tenant/acme/patient'))).toBeFalse();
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
