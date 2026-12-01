import {ApplicationConfig, provideZoneChangeDetection} from '@angular/core';
import {provideRouter, withComponentInputBinding} from '@angular/router';
import {provideHttpClient, withInterceptors} from '@angular/common/http';
import {provideAnimationsAsync} from '@angular/platform-browser/animations/async';
import {provideSandboxTheme} from '@cerbeor/sandbox-ui/theme';
import {provideSandboxLayout} from '@cerbeor/sandbox-ui/layout';
import {IisShellContext} from './shared/layout/iis-shell-context';

import {routes} from './app.routes';
import {authInterceptor, errorInterceptor, provideSandboxCore} from '@cerbeor/sandbox-ui/core';
import {IIS_ERROR_TOAST, IisAuthAdapter} from './core/auth/iis-auth.adapter';
import {MessageService} from 'primeng/api';
import {DialogService} from 'primeng/dynamicdialog';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({eventCoalescing: true}),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    provideSandboxCore({auth: IisAuthAdapter, errorToast: IIS_ERROR_TOAST}),
    provideSandboxLayout({context: IisShellContext}),
    provideAnimationsAsync(),
      MessageService,
      DialogService,
    provideSandboxTheme({primary: 'green', storageKey: 'iis-color-scheme'}),
  ],
};
