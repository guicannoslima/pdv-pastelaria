import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { ClienteForm } from './cliente-form';

const maria = {
  id: 1, nome: 'Maria Souza', telefone: '(11) 98888-7777', endereco: 'Rua das Flores, 10',
  observacoes: 'Sem cebola', criado_em: '2026-11-05T15:30:00Z',
};

describe('ClienteForm (cadastro)', () => {
  let http: HttpTestingController;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClienteForm],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  it('cadastra um cliente novo e volta para a pesquisa mostrando ele', () => {
    const fixture = TestBed.createComponent(ClienteForm);
    fixture.detectChanges();
    const tela: any = fixture.componentInstance;

    tela.alterarCampo('nome', 'Maria Souza');
    tela.salvar();

    const pedido = http.expectOne('/api/clientes/');
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body.nome).toBe('Maria Souza');
    pedido.flush(maria);
    expect(navegar).toHaveBeenCalledWith(['/clientes'], { queryParams: { id: 1 } });
  });

  it('carrega o cliente e altera com PUT', () => {
    const fixture = TestBed.createComponent(ClienteForm);
    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();
    http.expectOne('/api/clientes/1/').flush(maria);
    const tela: any = fixture.componentInstance;
    expect(tela.formulario().endereco).toBe('Rua das Flores, 10');

    tela.alterarCampo('endereco', 'Rua Nova, 5');
    tela.salvar();

    const pedido = http.expectOne('/api/clientes/1/');
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body.endereco).toBe('Rua Nova, 5');
    pedido.flush({ ...maria, endereco: 'Rua Nova, 5' });
    expect(navegar).toHaveBeenCalled();
  });

  it('não envia sem nome', () => {
    const fixture = TestBed.createComponent(ClienteForm);
    fixture.detectChanges();
    const tela: any = fixture.componentInstance;
    tela.salvar();
    expect(tela.erro()).toBe('Informe o nome do cliente.');
  });
});
