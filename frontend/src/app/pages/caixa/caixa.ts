import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { CaixaSessao, Cliente, FormaPagamento, ItemCarrinho, Produto } from '../../models';
import { Clientes } from '../../services/clientes';
import { Pdv, mensagemDeErro } from '../../services/pdv';

@Component({
  selector: 'app-caixa',
  imports: [FormsModule, CurrencyPipe, RouterLink],
  templateUrl: './caixa.html',
  styleUrl: './caixa.css',
})
export class Caixa implements OnInit {
  private pdv = inject(Pdv);
  private clientesApi = inject(Clientes);
  private router = inject(Router);

  /** Vem do endereço /caixa?cliente=5 (botão "Registrar venda" na tela do cliente) */
  readonly cliente = input<string>();

  protected readonly formasPagamento: { valor: FormaPagamento; nome: string }[] = [
    { valor: 'dinheiro', nome: 'Dinheiro' },
    { valor: 'pix', nome: 'Pix' },
    { valor: 'debito', nome: 'Cartão de Débito' },
    { valor: 'credito', nome: 'Cartão de Crédito' },
    { valor: 'prazo', nome: 'Venda à prazo' }, // o cliente paga depois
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

  // Cliente da venda (opcional)
  protected readonly clienteVenda = signal<Cliente | null>(null);
  protected readonly buscaCliente = signal('');
  protected readonly resultadosCliente = signal<Cliente[]>([]);
  protected readonly buscouCliente = signal(false);

  /** Venda à prazo precisa de cliente (é quem vai pagar depois) */
  protected readonly faltaClienteAPrazo = computed(() => this.formaPagamento() === 'prazo' && !this.clienteVenda());

  /** computed: recalcula o total sozinho sempre que o carrinho muda. */
  protected readonly total = computed(() =>
    this.carrinho().reduce((soma, item) => soma + Number(item.produto.preco_venda) * item.quantidade, 0),
  );

  constructor() {
    this.carregarCaixa();
  }

  /** Se a tela foi aberta a partir de um cliente (?cliente=5), já deixa ele escolhido */
  ngOnInit(): void {
    const id = this.cliente();
    if (!id) return;
    this.clientesApi.buscar(Number(id)).subscribe({
      next: (cliente) => this.clienteVenda.set(cliente),
      error: () => this.erro.set('Cliente não encontrado. A venda pode seguir sem cliente.'),
    });
  }

  // ----- Cliente da venda -----

  buscarCliente(): void {
    const texto = this.buscaCliente().trim();
    if (!texto) return;

    this.clientesApi.listar(texto).subscribe({
      next: (clientes) => {
        this.buscouCliente.set(true);
        // Só um cliente encontrado: já escolhe
        if (clientes.length === 1) {
          this.escolherCliente(clientes[0]);
        } else {
          this.resultadosCliente.set(clientes);
        }
      },
      error: (erro) => this.erro.set(mensagemDeErro(erro)),
    });
  }

  escolherCliente(cliente: Cliente): void {
    this.clienteVenda.set(cliente);
    this.buscaCliente.set('');
    this.resultadosCliente.set([]);
    this.buscouCliente.set(false);
  }

  removerCliente(): void {
    this.clienteVenda.set(null);
    // Tira o ?cliente= do endereço, para não voltar a escolher ao recarregar a página
    if (this.cliente()) this.router.navigate(['/caixa'], { replaceUrl: true });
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
    if (!this.carrinho().length || this.faltaClienteAPrazo()) return;
    if (!confirm('Tem certeza que deseja finalizar a venda?')) return;

    this.limparMensagens();
    this.enviando.set(true);
    this.pdv.finalizarVenda(this.formaPagamento(), this.carrinho(), this.clienteVenda()?.id ?? null).subscribe({
      next: (venda) => {
        const valor = Number(venda.valor_total).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        const para = venda.cliente_nome ? ` para ${venda.cliente_nome}` : '';
        this.sucesso.set(`Venda nº ${venda.id} finalizada${para}: ${valor} (${venda.forma_pagamento_display}).`);
        this.carrinho.set([]);
        this.formaPagamento.set('dinheiro');
        // Cada venda é independente: a próxima começa sem cliente
        this.removerCliente();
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
