import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { DetalheCaixa } from './detalhe-caixa';

registerLocaleData(localePt);

const detalhe = {
  sessao: {
    id: 3, usuario: 'Guilherme', status: 'fechado', valor_abertura: '100.00',
    data_abertura: '2026-11-03T13:00:00Z', valor_fechamento: '95.00', data_fechamento: '2026-11-04T00:00:00Z',
    resumo: {
      quantidade_vendas: 1, vendas_canceladas: 1, total_vendas: '20.00',
      vendas_por_forma: { dinheiro: '20.00', pix: '0.00', debito: '0.00', credito: '0.00' },
      reforcos: '0.00', sangrias: '20.00', dinheiro_esperado: '100.00', diferenca: '-5.00',
      total_esperado: '100.00', total_informado: '95.00', conferencia_completa: true,
      conferencia: [
        { forma: 'dinheiro', nome: 'Dinheiro', esperado: '100.00', informado: '95.00', diferenca: '-5.00' },
        { forma: 'pix', nome: 'Pix', esperado: '0.00', informado: '0.00', diferenca: '0.00' },
        { forma: 'debito', nome: 'Cartão de Débito', esperado: '0.00', informado: '0.00', diferenca: '0.00' },
        { forma: 'credito', nome: 'Cartão de Crédito', esperado: '0.00', informado: '0.00', diferenca: '0.00' },
      ],
    },
  },
  movimentos: [{ id: 1, tipo: 'sangria', tipo_display: 'Sangria', valor: '20.00', descricao: 'Banco',
                 data_hora: '2026-11-03T15:00:00Z', cancelado: false, cancelado_em: null }],
  vendas: [
    { id: 10, status: 'finalizada', valor_total: '20.00', forma_pagamento_display: 'Dinheiro', itens: [],
      data_hora: '2026-11-03T14:00:00Z', cliente_nome: null },
    { id: 11, status: 'cancelada', valor_total: '8.00', forma_pagamento_display: 'Pix', itens: [],
      data_hora: '2026-11-03T14:10:00Z', cliente_nome: 'Maria' },
  ],
};

describe('DetalheCaixa', () => {
  let http: HttpTestingController;

  async function abrir(id: string) {
    const fixture = TestBed.createComponent(DetalheCaixa);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DetalheCaixa],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: LOCALE_ID, useValue: 'pt-BR' },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('mostra a conferência com a falta, as sangrias e as vendas (canceladas riscadas)', async () => {
    const fixture = await abrir('3');
    http.expectOne('/api/caixas/3/').flush(detalhe);
    await fixture.whenStable();

    const tela: HTMLElement = fixture.nativeElement;
    const texto = tela.textContent!.replace(/\s/g, ' ');
    expect(texto).toContain('Caixa nº 3');
    expect(texto).toContain('Faltou R$ 5,00');
    expect(texto).toContain('Dinheiro (gaveta)');
    expect(texto).toContain('Banco');
    expect(texto).toContain('1 cancelada(s)');
    expect(tela.querySelectorAll('tr.desfeito').length).toBe(1);
  });

  it('avisa quando o caixa não existe', async () => {
    const fixture = await abrir('999');
    http.expectOne('/api/caixas/999/').flush({ detail: 'Not found.' }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Caixa não encontrado.');
  });
});
