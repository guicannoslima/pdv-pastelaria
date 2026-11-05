import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AbasCaixa } from '../../components/abas-caixa/abas-caixa';
import { CaixaSessao, ResultadoFechamento } from '../../models';
import { Pdv, mensagemDeErro } from '../../services/pdv';

@Component({
  selector: 'app-fechamento',
  imports: [FormsModule, CurrencyPipe, DatePipe, RouterLink, AbasCaixa],
  templateUrl: './fechamento.html',
  styleUrl: './fechamento.css',
})
export class Fechamento {
  private pdv = inject(Pdv);

  protected readonly carregando = signal(true);
  protected readonly sessao = signal<CaixaSessao | null>(null);
  protected readonly valorContado = signal<number | null>(null);
  protected readonly enviando = signal(false);
  protected readonly erro = signal<string | null>(null);

  /** Preenchido depois que o caixa é fechado */
  protected readonly resultado = signal<ResultadoFechamento | null>(null);

  protected readonly diferenca = computed(() => Number(this.resultado()?.diferenca ?? 0));

  /** O Django devolve a diferença; o valor esperado é o contado menos a diferença. */
  protected readonly valorEsperado = computed(() => {
    const r = this.resultado();
    return r ? Number(r.sessao.valor_fechamento) - this.diferenca() : 0;
  });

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
    const valor = this.valorContado();
    if (valor === null || valor < 0) return;
    if (!confirm('Depois de fechado, o caixa não pode ser reaberto. Confirmar o fechamento?')) return;

    this.erro.set(null);
    this.enviando.set(true);
    this.pdv.fecharCaixa(valor).subscribe({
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
