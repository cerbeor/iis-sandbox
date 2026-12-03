import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideNoopAnimations} from '@angular/platform-browser/animations';
import {AuthService} from '../../../core/services/auth.service';
import {LoginComponent} from './login.component';

describe('LoginComponent', () => {
  function render(query: Record<string, string>) {
    const auth = jasmine.createSpyObj<AuthService>('AuthService', ['loginWithForm', 'error', 'loading', 'getGitHubLoginUrl']);
    auth.error.and.returnValue(null);
    auth.loading.and.returnValue(false);
    auth.getGitHubLoginUrl.and.returnValue('/iis/oauth2/authorization/github');
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideNoopAnimations(),
        {provide: AuthService, useValue: auth},
        {provide: ActivatedRoute, useValue: {snapshot: {queryParamMap: convertToParamMap(query)}}},
      ],
    });
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    return {component: fixture.componentInstance, auth};
  }

  it("passes the guard's redirectTo to the login", () => {
    const {component, auth} = render({redirectTo: '/t/ok/dashboard'});
    component.userId.set('alice');
    component.password.set('pw');

    component.onLogin();

    expect(auth.loginWithForm).toHaveBeenCalledOnceWith('alice', 'pw', undefined, '/t/ok/dashboard');
  });

  it('logs in without a target when there is none', () => {
    const {component, auth} = render({});
    component.userId.set('alice');
    component.password.set('pw');
    component.tenantName.set('ok');

    component.onLogin();

    expect(auth.loginWithForm).toHaveBeenCalledOnceWith('alice', 'pw', 'ok', null);
  });
});
