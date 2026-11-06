import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { HistoricoCaixas } from './historico-caixas';

registerLocaleData(localePt);

function caixa(id: number, status: string, contado: string | null, esperado: string, diferenca: string | null) {
  return {
    id, usuario: 'Guilherme', status, valor_abertura: '100.00', data_abertura: '2026-11-03T13:00:00Z',
    valor_fechamento: contado, data_fechamento: contado ? '2026-11-04T00:00:00Z' : null,
    resumo: {
      quantidade_vendas: 3, vendas_canceladas: 0, total_vendas: '90.00',
      vendas_por_forma: { dinheiro: '50.00', pix: '40.00', debito: '0.00', credito: '0.00' },
      reforcos: '0.00', sangrias: '0.00', dinheiro_esperado: esperado, diferenca,
      // Nos testes, esperado/informado já são os totais de todas as formas
      total_esperado: esperado, total_informado: contado, conferencia: [], conferencia_completa: contado !== null,
    },
  };
}

describe('HistoricoCaixas', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HistoricoCaixas],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: LOCALE_ID, useValue: 'pt-BR' },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista todos os caixas com esperado, contado e diferença, e soma sobras e faltas', async () => {
    const fixture = TestBed.createComponent(HistoricoCaixas);
    http.expectOne('/api/caixas/').flush([
      caixa(4, 'aberto', null, '150.00', null),
      caixa(3, 'fechado', '148.00', '150.00', '-2.00'),
      caixa(2, 'fechado', '153.00', '150.00', '3.00'),
      caixa(1, 'fechado', '150.00', '150.00', '0.00'),
    ]);
    await fixture.whenStable();

    const tela: HTMLElement = fixture.nativeElement;
    const texto = tela.textContent!.replace(/\s/g, ' ');
    expect(tela.querySelectorAll('tbody tr').length).toBe(4);
    expect(texto).toContain('Faltou R$ 2,00');
    expect(texto).toContain('Sobrou R$ 3,00');
    expect(texto).toContain('Sem diferença');
    expect(texto).toContain('1 sem diferença');
    expect(tela.querySelector('a[href="/controle-caixa/3"]')).not.toBeNull();

    const totais = (fixture.componentInstance as any).totais();
    expect(totais).toEqual({ fechados: 3, certos: 1, sobras: 3, faltas: 2 });
  });
});
