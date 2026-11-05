import { Routes } from '@angular/router';

import { authGuard } from './guards/auth-guard';
import { Caixa } from './pages/caixa/caixa';
import { Login } from './pages/login/login';

// Cada rota liga um endereço a uma tela (componente).
export const routes: Routes = [
  { path: 'login', component: Login, title: 'Entrar | PDV Pastelaria' },
  { path: 'caixa', component: Caixa, canActivate: [authGuard], title: 'Caixa | PDV Pastelaria' },
  // Endereço vazio (http://localhost:4200/) vai para o caixa
  { path: '', redirectTo: 'caixa', pathMatch: 'full' },
  // Qualquer endereço desconhecido também vai para o caixa
  { path: '**', redirectTo: 'caixa' },
];
