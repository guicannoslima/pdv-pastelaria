import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { CaixaSessao, FormaPagamento, ItemCarrinho, Produto } from '../../models';
import { Pdv, mensagemDeErro } from '../../services/pdv';

@Component({
  selector: 'app-caixa',
  imports: [FormsModule, CurrencyPipe],
  templateUrl: './caixa.html',
  styleUrl: './caixa.css',
})
export class Caixa {
  private pdv = inject(Pdv);

  protected readonly formasPagamento: { valor: FormaPagamento; nome: string }[] = [
    { valor: 'dinheiro', nome: 'Dinheiro' },
    { valor: 'pix', nome: 'Pix' },
    { valor: 'debito', nome: 'Cartão de Débito' },
    { valor: 'credito', nome: 'Cartão de Crédito' },
  ];

  // ----- Estado da tela -----
  protected readonly carregando = signal(true);
  protected readonly sessao = signal<CaixaSessao | null>(null);
  protected readonly erro = signal<string | null>(null);
  protected readonly sucesso = signal<string | null>(null);
  protected readonly enviando = signal(false);

  // Abertura de caixa
  protected readonly valorAbertura = signal<number | null>(null);

  // Busca de produtos
  protected readonly busca = signal('');
  protected readonly quantidade = signal(1);
  protected readonly resultados = signal<Produto[]>([]);
  protected readonly buscou = signal(false);

  // Carrinho
  protected readonly carrinho = signal<ItemCarrinho[]>([]);
  protected readonly formaPagamento = signal<FormaPagamento>('dinheiro');

  /** computed: recalcula o total sozinho sempre que o carrinho muda. */
  protected readonly total = computed(() =>
    this.carrinho().reduce((soma, item) => soma + Number(item.produto.preco_venda) * item.quantidade, 0),
  );

  constructor() {
    this.carregarCaixa();
  }

  carregarCaixa(): void {
    this.carregando.set(true);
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

  abrirCaixa(): void {
    const valor = this.valorAbertura();
    if (valor === null || valor < 0) return;

    this.limparMensagens();
    this.pdv.abrirCaixa(valor).subscribe({
      next: (sessao) => this.sessao.set(sessao),
      error: (erro) => this.erro.set(mensagemDeErro(erro)),
    });
  }

  buscar(): void {
    const texto = this.busca().trim();
    if (!texto) return;

    this.limparMensagens();
    this.pdv.buscarProdutos(texto).subscribe({
      next: (produtos) => {
        this.buscou.set(true);
        // Se só um produto bate com a busca (ex.: leitor de código de barras), já adiciona
        if (produtos.length === 1) {
          this.adicionar(produtos[0]);
        } else {
          this.resultados.set(produtos);
        }
      },
      error: (erro) => this.erro.set(mensagemDeErro(erro)),
    });
  }

  adicionar(produto: Produto): void {
    const qtd = this.quantidade();
    if (!qtd || qtd <= 0) return;

    // update() recebe o valor atual e devolve o novo valor.
    // Se o produto já está no carrinho, soma a quantidade; senão, cria um item novo.
    this.carrinho.update((itens) => {
      const existente = itens.find((item) => item.produto.id === produto.id);
      if (existente) {
        return itens.map((item) =>
          item.produto.id === produto.id ? { ...item, quantidade: item.quantidade + qtd } : item,
        );
      }
      return [...itens, { produto, quantidade: qtd }];
    });

    // Prepara para o próximo item
    this.busca.set('');
    this.quantidade.set(1);
    this.resultados.set([]);
    this.buscou.set(false);
  }

  remover(produtoId: number): void {
    this.carrinho.update((itens) => itens.filter((item) => item.produto.id !== produtoId));
  }

  limparCarrinho(): void {
    if (this.carrinho().length && confirm('Tem certeza que deseja limpar o carrinho?')) {
      this.carrinho.set([]);
    }
  }

  finalizarVenda(): void {
    if (!this.carrinho().length || !confirm('Tem certeza que deseja finalizar a venda?')) return;

    this.limparMensagens();
    this.enviando.set(true);
    this.pdv.finalizarVenda(this.formaPagamento(), this.carrinho()).subscribe({
      next: (venda) => {
        const valor = Number(venda.valor_total).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        this.sucesso.set(`Venda nº ${venda.id} finalizada: ${valor} (${venda.forma_pagamento_display}).`);
        this.carrinho.set([]);
        this.formaPagamento.set('dinheiro');
        this.enviando.set(false);
      },
      error: (erro) => {
        // Ex.: "Estoque insuficiente para o insumo Massa do produto Pastel"
        this.erro.set(mensagemDeErro(erro));
        this.enviando.set(false);
      },
    });
  }

  private limparMensagens(): void {
    this.erro.set(null);
    this.sucesso.set(null);
  }
}
