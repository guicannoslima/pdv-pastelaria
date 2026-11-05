import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/**
 * Título das telas do Caixa (fica sobre a faixa escura do topo), com as
 * abas internas "Caixa atual" e "Histórico de caixas".
 */
@Component({
  selector: 'app-abas-caixa',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="titulo-pagina">
      <div>
        <h2>Caixa</h2>
        <p>{{ subtitulo() }}</p>
      </div>
      <nav class="abas" aria-label="Seções do caixa">
        <!-- exact: só fica ativo em /controle-caixa, não em /controle-caixa/historico -->
        <a routerLink="/controle-caixa" routerLinkActive="ativa" [routerLinkActiveOptions]="{ exact: true }">
          Caixa atual
        </a>
        <a routerLink="/controle-caixa/historico" routerLinkActive="ativa" [class.ativa-forcada]="historicoAtivo()">
          Histórico de caixas
        </a>
      </nav>
    </header>
  `,
  styles: `
    /* Seletor "segmentado": as opções numa caixinha, a escolhida em destaque */
    .abas {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 4px;
      padding: 4px;
      background: var(--segmentado-fundo);
      border-radius: 12px;
    }
    a {
      padding: 8px 18px;
      border-radius: 9px;
      color: var(--texto-suave);
      font-weight: 600;
      text-decoration: none;
      transition: background 0.15s, color 0.15s;
    }
    a:hover {
      color: var(--texto);
      background: var(--segmentado-hover);
    }
    a.ativa,
    a.ativa-forcada {
      background: var(--superficie);
      color: var(--texto);
      box-shadow: 0 1px 3px rgba(60, 40, 10, 0.15);
    }
    /* Risquinho no degradê do logo embaixo da aba escolhida */
    a.ativa::after,
    a.ativa-forcada::after {
      content: '';
      display: block;
      height: 3px;
      margin-top: 4px;
      border-radius: 3px;
      background: var(--degrade-marca);
    }
  `,
})
export class AbasCaixa {
  /** Frase curta abaixo do título, diferente em cada tela */
  readonly subtitulo = input('Abertura, sangria, reforço e fechamento.');
  /** Marca a aba Histórico também fora de /historico (ex.: no detalhe de um caixa) */
  readonly historicoAtivo = input(false);
}
