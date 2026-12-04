import {provideHttpClient, withInterceptors} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree} from '@angular/router';
import {authInterceptor, errorInterceptor, GLOBAL_ERROR_TOAST_KEY, provideSandboxCore} from '@cerbeor/sandbox-ui/core';
import {MessageService} from 'primeng/api';
import {Observable} from 'rxjs';
import {routes} from '../../app.routes';
import {MainLayoutComponent} from '../../shared/layout/main-layout/main-layout.component';
import {IIS_ERROR_TOAST, IisAuthAdapter} from '../auth/iis-auth.adapter';
import {AuthService} from '../services/auth.service';
import {sessionGuard} from './session.guard';

const AUTH_URL = '/iis/rest/authentication';
const SIGNED_IN = {authenticated: true, name: 'alice', authorities: []};
const ANONYMOUS = {authenticated: true, name: 'anonymousUser', authorities: []};
const LOGIN_TREE = {} as UrlTree;

/** The app's real HTTP stack (auth and error interceptors), with the backend mocked. */
function setup() {
  const router = jasmine.createSpyObj<Router>('Router', ['navigate', 'navigateByUrl', 'createUrlTree']);
  router.navigate.and.resolveTo(true);
  router.createUrlTree.and.returnValue(LOGIN_TREE);
  router.navigateByUrl.and.resolveTo(true);
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
      provideHttpClientTesting(),
      provideSandboxCore({auth: IisAuthAdapter, errorToast: IIS_ERROR_TOAST}),
      MessageService,
      {provide: Router, useValue: router},
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const auth = TestBed.inject(AuthService);
  const toast = spyOn(TestBed.inject(MessageService), 'add');

  /** Runs the guard as a navigation would, and records what it decided. */
  function navigate(): {allowed: boolean | UrlTree | undefined} {
    const outcome: {allowed: boolean | UrlTree | undefined} = {allowed: undefined};
    const result = TestBed.runInInjectionContext(() =>
      sessionGuard({} as ActivatedRouteSnapshot, {url: '/t/ok/patients'} as RouterStateSnapshot),
    ) as Observable<boolean | UrlTree>;
    result.subscribe((allowed) => (outcome.allowed = allowed));
    return outcome;
  }

  /** The first session check, as authGuard does it when the app loads. */
  function signIn(): void {
    auth.ensureLoaded().subscribe();
    http.expectOne(AUTH_URL).flush(SIGNED_IN);
  }

  return {http, auth, toast, router, navigate, signIn};
}

describe('sessionGuard', () => {
  // The route check below configures no TestBed, hence no HttpTestingController to verify.
  afterEach(() => TestBed.inject(HttpTestingController, null)?.verify());

  it('is installed on the main layout and runs on every navigation', () => {
    const layout = routes.find((route) => route.component === MainLayoutComponent);

    expect(layout?.canActivate).toContain(sessionGuard);
    expect(layout?.runGuardsAndResolvers).toBe('always');
  });

  it('leaves the first session check to authGuard', () => {
    const {http, navigate} = setup();

    expect(navigate().allowed).toBeTrue();
    http.expectNone(AUTH_URL);
  });

  it('asks the API about the session on each navigation', () => {
    const {http, navigate, signIn} = setup();
    signIn();

    navigate();
    navigate();

    expect(http.match(AUTH_URL).length).toBe(2);
  });

  it('shows the error the API raised as a toast, and lets the navigation through', () => {
    const {http, auth, toast, router, navigate, signIn} = setup();
    signIn();

    const outcome = navigate();
    http.expectOne(AUTH_URL).flush(
      {message: 'Session lookup failed', type: 'IllegalStateException', traceId: 'trace-42'},
      {status: 500, statusText: 'Internal Server Error'},
    );

    expect(outcome.allowed).toBeTrue();
    expect(toast).toHaveBeenCalledOnceWith(jasmine.objectContaining({
      key: GLOBAL_ERROR_TOAST_KEY,
      severity: 'error',
      summary: 'Session lookup failed',
      detail: 'IllegalStateException – trace-42',
      sticky: true,
    }));
    expect(router.navigate).not.toHaveBeenCalled();
    expect(auth.isAuthenticated()).toBeTrue();
  });

  it('shows a toast when the API cannot be reached', () => {
    const {http, toast, navigate, signIn} = setup();
    signIn();

    const outcome = navigate();
    http.expectOne(AUTH_URL).error(new ProgressEvent('error'), {status: 0, statusText: 'Unknown Error'});

    expect(outcome.allowed).toBeTrue();
    expect(toast).toHaveBeenCalledOnceWith(jasmine.objectContaining({key: GLOBAL_ERROR_TOAST_KEY}));
  });

  it('sends the user to log in again, then back where they were going, once the server forgot them', () => {
    const {http, auth, toast, router, navigate, signIn} = setup();
    signIn();

    const outcome = navigate();
    http.expectOne(AUTH_URL).flush(ANONYMOUS);

    expect(outcome.allowed).toBe(LOGIN_TREE);
    expect(router.createUrlTree).toHaveBeenCalledOnceWith(['/login'], {queryParams: {redirectTo: '/t/ok/patients'}});
    expect(auth.isAuthenticated()).toBeFalse();
    expect(toast).not.toHaveBeenCalled();
  });

  it('lets the navigation through while the server still knows the user', () => {
    const {http, auth, router, navigate, signIn} = setup();
    signIn();

    const outcome = navigate();
    http.expectOne(AUTH_URL).flush(SIGNED_IN);

    expect(outcome.allowed).toBeTrue();
    expect(router.createUrlTree).not.toHaveBeenCalled();
    expect(auth.isAuthenticated()).toBeTrue();
  });
});
