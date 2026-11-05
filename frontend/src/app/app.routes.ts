import { Routes } from '@angular/router';

import { authGuard } from './guards/auth-guard';
import { Caixa } from './pages/caixa/caixa';
import { ClienteForm } from './pages/cliente-form/cliente-form';
import { ControleCaixa } from './pages/controle-caixa/controle-caixa';
import { DetalheCaixa } from './pages/detalhe-caixa/detalhe-caixa';
import { HistoricoCaixas } from './pages/historico-caixas/historico-caixas';
import { Clientes } from './pages/clientes/clientes';
import { Fechamento } from './pages/fechamento/fechamento';
import { Login } from './pages/login/login';
import { VendasDoDia } from './pages/vendas-do-dia/vendas-do-dia';

// Cada rota liga um endereço a uma tela (componente).
export const routes: Routes = [
  { path: 'login', component: Login, title: 'Entrar | Pastelaria Cannos' },
  { path: 'caixa', component: Caixa, canActivate: [authGuard], title: 'Caixa | Pastelaria Cannos' },
  { path: 'vendas-do-dia', component: VendasDoDia, canActivate: [authGuard], title: 'Vendas do dia | Pastelaria Cannos' },
  // Aba "Caixa": situação do caixa e ações sobre ele (o fechamento fica dentro dela)
  { path: 'controle-caixa', component: ControleCaixa, canActivate: [authGuard], title: 'Caixa | Pastelaria Cannos' },
  { path: 'controle-caixa/fechar', component: Fechamento, canActivate: [authGuard], title: 'Fechar caixa | Pastelaria Cannos' },
  { path: 'controle-caixa/historico', component: HistoricoCaixas, canActivate: [authGuard], title: 'Histórico de caixas | Pastelaria Cannos' },
  // Precisa vir depois de "fechar" e "historico", senão o Angular acharia que "historico" é um id
  { path: 'controle-caixa/:id', component: DetalheCaixa, canActivate: [authGuard], title: 'Detalhe do caixa | Pastelaria Cannos' },
  // Endereço antigo do fechamento continua funcionando
  { path: 'fechamento', redirectTo: 'controle-caixa/fechar' },
  { path: 'clientes', component: Clientes, canActivate: [authGuard], title: 'Clientes | Pastelaria Cannos' },
  { path: 'clientes/novo', component: ClienteForm, canActivate: [authGuard], title: 'Novo cliente | Pastelaria Cannos' },
  { path: 'clientes/:id/editar', component: ClienteForm, canActivate: [authGuard], title: 'Alterar cliente | Pastelaria Cannos' },
  // Endereço vazio (http://localhost:4200/) vai para o caixa
  { path: '', redirectTo: 'caixa', pathMatch: 'full' },
  // Qualquer endereço desconhecido também vai para o caixa
  { path: '**', redirectTo: 'caixa' },
];
