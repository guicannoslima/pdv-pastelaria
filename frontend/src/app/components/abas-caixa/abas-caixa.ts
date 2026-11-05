import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Abas internas da tela Caixa: "Caixa atual" e "Histórico de caixas" */
@Component({
  selector: 'app-abas-caixa',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="abas" aria-label="Seções do caixa">
      <!-- exact: só fica ativo em /controle-caixa, não em /controle-caixa/historico -->
      <a routerLink="/controle-caixa" routerLinkActive="ativa" [routerLinkActiveOptions]="{ exact: true }">
        Caixa atual
      </a>
      <a routerLink="/controle-caixa/historico" routerLinkActive="ativa">Histórico de caixas</a>
    </nav>
  `,
  styles: `
    .abas {
      display: flex;
      gap: 4px;
      border-bottom: 2px solid #e0ab14;
      margin-bottom: 16px;
      flex-wrap: wrap;
    }
    a {
      padding: 8px 16px;
      color: #1a1a1a;
      text-decoration: none;
      font-weight: bold;
      border-radius: 6px 6px 0 0;
    }
    a:hover {
      background: #fff6db;
    }
    a.ativa {
      background: #ffc72c;
    }
  `,
})
export class AbasCaixa {}
