import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AbasCaixa } from '../../components/abas-caixa/abas-caixa';
import { ConferenciaCaixa } from '../../components/conferencia-caixa/conferencia-caixa';
import { DetalheCaixa as Detalhe, FormaPagamento } from '../../models';
import { Pdv, mensagemDeErro, resumoItens } from '../../services/pdv';

const NOMES_FORMA: Record<FormaPagamento, string> = {
  dinheiro: 'Dinheiro', pix: 'Pix', debito: 'Cartão de Débito', credito: 'Cartão de Crédito',
  prazo: 'Venda à prazo',
};

/** /controle-caixa/:id — tudo sobre um caixa: conferência, vendas por forma, sangrias, reforços e vendas. */
@Component({
  selector: 'app-detalhe-caixa',
  imports: [CurrencyPipe, DatePipe, RouterLink, AbasCaixa, ConferenciaCaixa],
  templateUrl: './detalhe-caixa.html',
  styleUrl: './detalhe-caixa.css',
})
export class DetalheCaixa implements OnInit {
  private pdv = inject(Pdv);

  /** O ":id" da rota */
  readonly id = input.required<string>();

  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly detalhe = signal<Detalhe | null>(null);

  /** Vendas por forma de pagamento, na ordem Dinheiro, Pix, Débito, Crédito, à prazo */
  protected readonly porForma = computed(() => {
    const resumo = this.detalhe()?.sessao.resumo;
    if (!resumo) return [];
    return (Object.keys(NOMES_FORMA) as FormaPagamento[]).map((forma) => ({
      nome: NOMES_FORMA[forma],
      valor: resumo.vendas_por_forma[forma] ?? '0',
      foraDoCaixa: forma === 'prazo',
    }));
  });

  ngOnInit(): void {
    this.pdv.detalheCaixa(Number(this.id())).subscribe({
      next: (detalhe) => {
        this.detalhe.set(detalhe);
        this.carregando.set(false);
      },
      error: (erro) => {
        this.erro.set(erro?.status === 404 ? 'Caixa não encontrado.' : mensagemDeErro(erro));
        this.carregando.set(false);
      },
    });
  }

  protected readonly resumoItens = resumoItens;
}
