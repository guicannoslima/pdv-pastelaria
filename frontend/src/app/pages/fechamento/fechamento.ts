import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AbasCaixa } from '../../components/abas-caixa/abas-caixa';
import { ConferenciaCaixa } from '../../components/conferencia-caixa/conferencia-caixa';
import { CaixaSessao, ResultadoFechamento } from '../../models';
import { Pdv, mensagemDeErro } from '../../services/pdv';

/**
 * Fechamento do caixa: o operador informa o dinheiro contado na gaveta e
 * os totais de Pix (extrato) e de débito e crédito (relatório da maquininha).
 * O Django compara cada um com o que o sistema registrou.
 */
@Component({
  selector: 'app-fechamento',
  imports: [FormsModule, CurrencyPipe, DatePipe, RouterLink, AbasCaixa, ConferenciaCaixa],
  templateUrl: './fechamento.html',
  styleUrl: './fechamento.css',
})
export class Fechamento {
  private pdv = inject(Pdv);

  protected readonly carregando = signal(true);
  protected readonly sessao = signal<CaixaSessao | null>(null);
  protected readonly enviando = signal(false);
  protected readonly erro = signal<string | null>(null);

  // Valores conferidos (null = ainda não preenchido)
  protected readonly dinheiro = signal<number | null>(null);
  protected readonly pix = signal<number | null>(null);
  protected readonly debito = signal<number | null>(null);
  protected readonly credito = signal<number | null>(null);

  /** Só deixa fechar com os quatro valores preenchidos (zero vale) */
  protected readonly podeFechar = computed(() =>
    [this.dinheiro(), this.pix(), this.debito(), this.credito()].every((v) => v !== null && v >= 0),
  );

  /** Soma do que foi informado, para o operador conferir antes de fechar */
  protected readonly totalInformado = computed(
    () => (this.dinheiro() ?? 0) + (this.pix() ?? 0) + (this.debito() ?? 0) + (this.credito() ?? 0),
  );

  /** Preenchido depois que o caixa é fechado */
  protected readonly resultado = signal<ResultadoFechamento | null>(null);

  constructor() {
    this.pdv.situacaoCaixa().subscribe({
      next: (situacao) => {
        this.sessao.set(situacao.sessao_aberta);
        this.carregando.set(false);
      },
      error: (erro) => {
        this.erro.set(mensagemDeErro(erro));
        this.carregando.set(false);
      },
    });
  }

  fechar(): void {
    if (!this.podeFechar() || this.enviando()) return;
    if (!confirm('Depois de fechado, o caixa não pode ser reaberto. Confirmar o fechamento?')) return;

    this.erro.set(null);
    this.enviando.set(true);
    this.pdv
      .fecharCaixa({ dinheiro: this.dinheiro()!, pix: this.pix()!, debito: this.debito()!, credito: this.credito()! })
      .subscribe({
        next: (resultado) => {
          this.resultado.set(resultado);
          this.enviando.set(false);
        },
        error: (erro) => {
          this.erro.set(mensagemDeErro(erro));
          this.enviando.set(false);
        },
      });
  }
}
