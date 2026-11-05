import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { routes } from './app.routes';
import { authInterceptor } from './interceptors/auth-interceptor';

// Ensina o Angular a formatar números, datas e dinheiro no padrão brasileiro (R$ 1.234,56)
registerLocaleData(localePt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // withComponentInputBinding: partes do endereço (:id, ?id=) chegam nas telas como input()
    provideRouter(routes, withComponentInputBinding()),
    // Liga a comunicação com o servidor (HttpClient) e registra o interceptor do token
    provideHttpClient(withInterceptors([authInterceptor])),
    // Idioma padrão do sistema
    { provide: LOCALE_ID, useValue: 'pt-BR' },
  ],
};
