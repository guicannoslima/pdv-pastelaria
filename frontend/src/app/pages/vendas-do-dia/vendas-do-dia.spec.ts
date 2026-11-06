import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { vi } from 'vitest';

import { VendasDoDia } from './vendas-do-dia';

function venda(id: number, forma: string, display: string, valor: string) {
  return {
    id, data_hora: '2026-11-05T15:30:00Z', status: 'finalizada', forma_pagamento: forma,
    forma_pagamento_display: display, valor_total: valor,
    itens: [{ produto: 1, produto_nome: 'Pastel de carne', quantidade: '2.000', preco_unitario: '8.00', subtotal: valor }],
  };
}

registerLocaleData(localePt);

describe('VendasDoDia', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VendasDoDia],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: LOCALE_ID, useValue: 'pt-BR' },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('soma as vendas por forma de pagamento e resume os itens', async () => {
    const fixture = TestBed.createComponent(VendasDoDia);
    http.expectOne('/api/vendas/do-dia/').flush({
      vendas: [venda(1, 'pix', 'Pix', '16.00'), venda(2, 'dinheiro', 'Dinheiro', '16.00'), venda(3, 'pix', 'Pix', '8.00')],
      total: '40.00',
    });
    await fixture.whenStable();
    const tela: any = fixture.componentInstance;

    expect(tela.porFormaPagamento()).toEqual([
      { nome: 'Pix', valor: 24, foraDoCaixa: false },
      { nome: 'Dinheiro', valor: 16, foraDoCaixa: false },
    ]);
    expect(tela.resumoItens(tela.vendas()[0])).toBe('2x Pastel de carne');
    expect(fixture.nativeElement.textContent.replace(/\s/g, ' ')).toContain('R$ 40,00');
  });

  it('busca as vendas de outro dia pelo filtro de data e volta para o caixa aberto', async () => {
    const fixture = TestBed.createComponent(VendasDoDia);
    http.expectOne('/api/vendas/do-dia/').flush({ erro: 'Não há caixa aberto.' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    const tela: any = fixture.componentInstance;

    tela.escolherDia('2026-11-03');
    const pedido = http.expectOne((p) => p.url === '/api/vendas/do-dia/');
    expect(pedido.request.params.get('data')).toBe('2026-11-03');
    pedido.flush({ vendas: [venda(9, 'pix', 'Pix', '16.00')], total: '16.00' });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Vendas de 03/11/2026');

    // Dia anterior
    tela.andarDias(-1);
    const anterior = http.expectOne((p) => p.url === '/api/vendas/do-dia/');
    expect(anterior.request.params.get('data')).toBe('2026-11-02');
    anterior.flush({ vendas: [], total: '0' });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Nenhuma venda neste dia.');

    // Volta para o caixa aberto (sem data)
    tela.escolherDia('');
    const atual = http.expectOne((p) => p.url === '/api/vendas/do-dia/');
    expect(atual.request.params.has('data')).toBe(false);
    atual.flush({ vendas: [], total: '0' });
  });

  it('cancela uma venda do caixa aberto, risca na lista e tira do total', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(VendasDoDia);
    http.expectOne('/api/vendas/do-dia/').flush({
      vendas: [{ ...venda(1, 'pix', 'Pix', '16.00'), pode_cancelar: true },
               { ...venda(2, 'dinheiro', 'Dinheiro', '8.00'), pode_cancelar: true }],
      total: '24.00',
    });
    await fixture.whenStable();
    const tela: any = fixture.componentInstance;

    tela.cancelar(tela.vendas()[0]);
    const pedido = http.expectOne('/api/vendas/1/cancelar/');
    expect(pedido.request.method).toBe('POST');
    pedido.flush({ ...venda(1, 'pix', 'Pix', '16.00'), status: 'cancelada', pode_cancelar: false });
    await fixture.whenStable();

    expect(tela.total()).toBe(8);
    expect(tela.porFormaPagamento()).toEqual([{ nome: 'Dinheiro', valor: 8, foraDoCaixa: false }]);
    const elemento: HTMLElement = fixture.nativeElement;
    expect(elemento.querySelectorAll('tr.cancelada').length).toBe(1);
    expect(elemento.textContent).toContain('Venda nº 1 cancelada');
    expect(elemento.textContent).toContain('1 cancelada(s)');
  });

  it('não mostra o botão Cancelar em vendas de caixa fechado', async () => {
    const fixture = TestBed.createComponent(VendasDoDia);
    http.expectOne('/api/vendas/do-dia/').flush({
      vendas: [{ ...venda(1, 'pix', 'Pix', '16.00'), pode_cancelar: false }], total: '16.00',
    });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).not.toContain('Cancelar');
  });

  it('mostra o aviso do Django quando não há caixa aberto', async () => {
    const fixture = TestBed.createComponent(VendasDoDia);
    http.expectOne('/api/vendas/do-dia/').flush({ erro: 'Não há caixa aberto.' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Não há caixa aberto.');
  });
});
