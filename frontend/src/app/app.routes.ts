import { Routes } from '@angular/router';

import { authGuard } from './guards/auth-guard';
import { Caixa } from './pages/caixa/caixa';
import { ClienteForm } from './pages/cliente-form/cliente-form';
import { Clientes } from './pages/clientes/clientes';
import { Fechamento } from './pages/fechamento/fechamento';
import { Login } from './pages/login/login';
import { VendasDoDia } from './pages/vendas-do-dia/vendas-do-dia';

// Cada rota liga um endereço a uma tela (componente).
export const routes: Routes = [
  { path: 'login', component: Login, title: 'Entrar | Pastelaria Cannos' },
  { path: 'caixa', component: Caixa, canActivate: [authGuard], title: 'Caixa | Pastelaria Cannos' },
  { path: 'vendas-do-dia', component: VendasDoDia, canActivate: [authGuard], title: 'Vendas do dia | Pastelaria Cannos' },
  { path: 'fechamento', component: Fechamento, canActivate: [authGuard], title: 'Fechar caixa | Pastelaria Cannos' },
  { path: 'clientes', component: Clientes, canActivate: [authGuard], title: 'Clientes | Pastelaria Cannos' },
  { path: 'clientes/novo', component: ClienteForm, canActivate: [authGuard], title: 'Novo cliente | Pastelaria Cannos' },
  { path: 'clientes/:id/editar', component: ClienteForm, canActivate: [authGuard], title: 'Alterar cliente | Pastelaria Cannos' },
  // Endereço vazio (http://localhost:4200/) vai para o caixa
  { path: '', redirectTo: 'caixa', pathMatch: 'full' },
  // Qualquer endereço desconhecido também vai para o caixa
  { path: '**', redirectTo: 'caixa' },
];
