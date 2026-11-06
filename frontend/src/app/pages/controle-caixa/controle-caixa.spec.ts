import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { ControleCaixa } from './controle-caixa';

registerLocaleData(localePt);

const resumo = {
  quantidade_vendas: 2, vendas_canceladas: 0, total_vendas: '50.00',
  vendas_por_forma: { dinheiro: '30.00', pix: '20.00', debito: '0.00', credito: '0.00' },
  reforcos: '20.00', sangrias: '30.00', dinheiro_esperado: '120.00', diferenca: null,
    conferencia: [
      { forma: 'dinheiro', nome: 'Dinheiro', esperado: '120.00', informado: null, diferenca: null },
      { forma: 'pix', nome: 'Pix', esperado: '20.00', informado: null, diferenca: null },
      { forma: 'debito', nome: 'Cartão de Débito', esperado: '0.00', informado: null, diferenca: null },
      { forma: 'credito', nome: 'Cartão de Crédito', esperado: '0.00', informado: null, diferenca: null },
    ],
    total_esperado: '140.00', total_informado: null, conferencia_completa: false,
};

const sessao = {
  id: 7, usuario: 'Guilherme', status: 'aberto', valor_abertura: '100.00',
  data_abertura: '2026-11-05T12:00:00Z', valor_fechamento: null, data_fechamento: null, resumo,
};

const sangria = {
  id: 1, tipo: 'sangria', tipo_display: 'Sangria', valor: '30.00', descricao: 'Gás',
  data_hora: '2026-11-05T15:00:00Z', cancelado: false, cancelado_em: null,
};

/** A moeda usa espaço especial (não separável) entre "R$" e o número */
const textoDa = (tela: HTMLElement) => tela.textContent!.replace(/\s/g, ' ');

describe('ControleCaixa', () => {
  let http: HttpTestingController;

  function responderDetalhe(movimentos: unknown[] = [sangria], resumoCaixa = resumo) {
    http.expectOne('/api/caixas/7/').flush({ sessao: { ...sessao, resumo: resumoCaixa }, movimentos, vendas: [] });
  }

  async function abrirTela(aberto = true) {
    const fixture = TestBed.createComponent(ControleCaixa);
    http.expectOne('/api/caixa/').flush({ sessao_aberta: aberto ? sessao : null, ultimo_fechado: null });
    if (aberto) responderDetalhe();
    await fixture.whenStable();
    return fixture;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ControleCaixa],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: LOCALE_ID, useValue: 'pt-BR' },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('mostra a conta da gaveta, os movimentos e o botão de fechar', async () => {
    const fixture = await abrirTela();
    const tela: HTMLElement = fixture.nativeElement;
    const texto = textoDa(tela);
    expect(texto).toContain('Caixa nº 7');
    expect(texto).toContain('+ Vendas em dinheiro');
    expect(texto).toContain('R$ 30,00');
    expect(texto).toContain('= Deve ter na gaveta');
    expect(texto).toContain('R$ 120,00');
    expect(texto).toContain('Gás');
    expect(tela.querySelector('a[href="/controle-caixa/fechar"]')?.textContent).toContain('Fechar caixa');
  });

  it('avisa quando não há caixa aberto e não mostra o botão de fechar', async () => {
    const fixture = await abrirTela(false);
    const tela: HTMLElement = fixture.nativeElement;
    expect(tela.textContent).toContain('Nenhum caixa aberto');
    expect(tela.querySelector('a[href="/controle-caixa/fechar"]')).toBeNull();
  });

  it('registra um reforço e recarrega o caixa', async () => {
    const fixture = await abrirTela();
    const tela: any = fixture.componentInstance;

    tela.tipo.set('reforco');
    tela.valor.set(20);
    tela.descricao.set('Troco');
    tela.registrar();

    const pedido = http.expectOne('/api/caixa/movimentos/');
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual({ tipo: 'reforco', valor: 20, descricao: 'Troco' });
    pedido.flush({ movimentos: [], dinheiro_esperado: '140.00' });
    responderDetalhe([sangria], { ...resumo, reforcos: '40.00', dinheiro_esperado: '140.00' });
    await fixture.whenStable();

    const texto = textoDa(fixture.nativeElement);
    expect(texto).toContain('Reforço registrado.');
    expect(texto).toContain('R$ 140,00');
    expect(tela.valor()).toBeNull(); // limpa o formulário
  });

  it('desfaz uma sangria depois de confirmar e mostra como desfeita', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = await abrirTela();
    const tela: any = fixture.componentInstance;

    tela.desfazer(sangria);
    const pedido = http.expectOne('/api/caixa/movimentos/1/desfazer/');
    expect(pedido.request.method).toBe('POST');
    pedido.flush({ movimentos: [], dinheiro_esperado: '150.00' });
    responderDetalhe([{ ...sangria, cancelado: true, cancelado_em: '2026-11-05T16:00:00Z' }],
      { ...resumo, sangrias: '0.00', dinheiro_esperado: '150.00' });
    await fixture.whenStable();

    const elemento: HTMLElement = fixture.nativeElement;
    expect(elemento.querySelector('tr.desfeito')).not.toBeNull();
    expect(textoDa(elemento)).toContain('Desfeito');
    expect(textoDa(elemento)).toContain('R$ 150,00');
  });

  it('não desfaz se o operador cancelar a confirmação', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const fixture = await abrirTela();
    (fixture.componentInstance as any).desfazer(sangria);
    http.expectNone('/api/caixa/movimentos/1/desfazer/');
  });

  it('mostra o erro do Django quando a sangria é maior que o dinheiro na gaveta', async () => {
    const fixture = await abrirTela();
    const tela: any = fixture.componentInstance;

    tela.valor.set(500);
    tela.registrar();
    http.expectOne('/api/caixa/movimentos/').flush(
      { erro: 'Não há dinheiro suficiente no caixa para esta sangria. Dinheiro na gaveta: R$ 120,00' },
      { status: 400, statusText: 'Bad Request' },
    );
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Não há dinheiro suficiente no caixa');
  });

  it('não envia valor zero', async () => {
    const fixture = await abrirTela();
    const tela: any = fixture.componentInstance;
    tela.valor.set(0);
    tela.registrar();
    http.expectNone('/api/caixa/movimentos/');
  });
});
