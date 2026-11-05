import { CurrencyPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';

import { CaixaSessao, ResumoCaixa } from '../../models';

/**
 * Conta do dinheiro da gaveta, linha a linha:
 *   abertura + vendas em dinheiro + reforços − sangrias = esperado
 * e, no caixa fechado, o valor contado e a diferença (sobra ou falta).
 *
 * Usada na aba Caixa e no detalhe de cada caixa do histórico.
 */
@Component({
  selector: 'app-conferencia-caixa',
  imports: [CurrencyPipe],
  templateUrl: './conferencia-caixa.html',
  styleUrl: './conferencia-caixa.css',
})
export class ConferenciaCaixa {
  readonly sessao = input.required<CaixaSessao>();
  readonly resumo = input.required<ResumoCaixa>();

  /** Número da diferença (positivo = sobrou, negativo = faltou), ou null se o caixa está aberto */
  protected readonly diferenca = computed(() => {
    const d = this.resumo().diferenca;
    return d === null ? null : Number(d);
  });
}
