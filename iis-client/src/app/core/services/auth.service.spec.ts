import {Router} from '@angular/router';
import {createHttpHarness} from '@cerbeor/sandbox-ui/testing';
import {AuthService, safeRedirect} from './auth.service';

const SIGNED_IN = {authenticated: true, name: 'alice', authorities: []};

describe('safeRedirect', () => {
  it('keeps in-app paths', () => {
    expect(safeRedirect('/t/ok/dashboard')).toBe('/t/ok/dashboard');
    expect(safeRedirect('/t/ok/patients?search=ada')).toBe('/t/ok/patients?search=ada');
  });

  it('drops missing, external and login targets', () => {
    for (const target of [null, undefined, '', 'https://evil.example', '//evil.example', '/\\evil.example',
      'dashboard', '/login', '/login?redirectTo=%2Fdashboard']) {
      expect(safeRedirect(target)).withContext(String(target)).toBeNull();
    }
  });
});

describe('AuthService.loginWithForm', () => {
  function setup() {
    const navigate = jasmine.createSpy('navigate').and.resolveTo(true);
    const navigateByUrl = jasmine.createSpy('navigateByUrl').and.resolveTo(true);
    const h = createHttpHarness(AuthService, [{provide: Router, useValue: {navigate, navigateByUrl}}]);
    return {h, navigate, navigateByUrl};
  }

  function logIn(h: ReturnType<typeof setup>['h']) {
    h.expectOne('POST', '/iis/login').flush('ok');
    h.expectOne('GET', '/iis/rest/authentication').flush(SIGNED_IN);
  }

  it('opens the page the guard stopped the user on', () => {
    const {h, navigate, navigateByUrl} = setup();

    h.service.loginWithForm('alice', 'pw', undefined, '/t/ok/dashboard');
    logIn(h);

    expect(navigateByUrl).toHaveBeenCalledOnceWith('/t/ok/dashboard');
    expect(navigate).not.toHaveBeenCalled();
    h.verify();
  });

  it("prefers redirectTo over the tenant typed in the form", () => {
    const {h, navigateByUrl} = setup();

    h.service.loginWithForm('alice', 'pw', 'other', '/t/ok/patients');
    logIn(h);

    expect(navigateByUrl).toHaveBeenCalledOnceWith('/t/ok/patients');
    h.expectNone('/iis/rest/tenant');
    h.verify();
  });

  it('falls back to /dashboard without a usable redirectTo', () => {
    const {h, navigate, navigateByUrl} = setup();

    h.service.loginWithForm('alice', 'pw', undefined, 'https://evil.example');
    logIn(h);

    expect(navigate).toHaveBeenCalledOnceWith(['/dashboard']);
    expect(navigateByUrl).not.toHaveBeenCalled();
    h.verify();
  });

  it("falls back to the typed tenant's dashboard", () => {
    const {h, navigate} = setup();

    h.service.loginWithForm('alice', 'pw', 'ok', null);
    logIn(h);
    h.expectOne('GET', '/iis/rest/tenant').flush([{orgId: 1, organizationName: 'ok'}]);

    expect(navigate).toHaveBeenCalledOnceWith(['/t/ok/dashboard']);
    h.verify();
  });
});
