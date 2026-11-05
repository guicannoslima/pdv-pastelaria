import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CaixaSessao } from '../../models';
import { Pdv, mensagemDeErro } from '../../services/pdv';

/**
 * Aba "Caixa": mostra a situação do caixa (aberto ou não) e
 * reúne as ações sobre ele, como o fechamento.
 */
@Component({
  selector: 'app-controle-caixa',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './controle-caixa.html',
  styleUrl: './controle-caixa.css',
})
export class ControleCaixa {
  private pdv = inject(Pdv);

  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly sessao = signal<CaixaSessao | null>(null);
  protected readonly ultimoFechado = signal<CaixaSessao | null>(null);

  constructor() {
    this.pdv.situacaoCaixa().subscribe({
      next: (situacao) => {
        this.sessao.set(situacao.sessao_aberta);
        this.ultimoFechado.set(situacao.ultimo_fechado);
        this.carregando.set(false);
      },
      error: (erro) => {
        this.erro.set(mensagemDeErro(erro));
        this.carregando.set(false);
      },
    });
  }
}
