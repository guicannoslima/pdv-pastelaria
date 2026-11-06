from decimal import Decimal

from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from estoque.models import Insumo
from produtos.models import Produto, ReceitaItem
from vendas.models import Venda


class ApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user('caixa', password='senha123')
        resp = self.client.post('/api/login/', {'username': 'caixa', 'password': 'senha123'})
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + resp.data['token'])

        self.refri = Produto.objects.create(nome='Refrigerante', codigo_barras='789', preco_venda='6.00',
                                            tipo='simples', quantidade_estoque=10)
        self.massa = Insumo.objects.create(nome='Massa', unidade_medida='un', quantidade_atual=5)
        self.pastel = Produto.objects.create(nome='Pastel de carne', codigo_barras='001',
                                             preco_venda='12.00', tipo='composto')
        ReceitaItem.objects.create(produto=self.pastel, insumo=self.massa, quantidade_necessaria=1)

    def test_sem_token_bloqueia(self):
        self.client.credentials()
        self.assertEqual(self.client.get('/api/produtos/').status_code, 401)

    def test_login_invalido(self):
        self.client.credentials()
        resp = self.client.post('/api/login/', {'username': 'caixa', 'password': 'errada'})
        self.assertEqual(resp.status_code, 400)

    def test_busca_produto(self):
        resp = self.client.get('/api/produtos/', {'busca': 'paste'})
        self.assertEqual([p['nome'] for p in resp.data], ['Pastel de carne'])

    def test_fluxo_completo(self):
        self.assertIsNone(self.client.get('/api/caixa/').data['sessao_aberta'])

        resp = self.client.post('/api/caixa/abrir/', {'valor_abertura': '100.00'}, format='json')
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(self.client.post('/api/caixa/abrir/', {'valor_abertura': '1'}).status_code, 400)

        resp = self.client.post('/api/vendas/', {
            'forma_pagamento': 'dinheiro',
            'itens': [{'produto_id': self.refri.id, 'quantidade': 2},
                      {'produto_id': self.pastel.id, 'quantidade': 3}],
        }, format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        self.assertEqual(Decimal(resp.data['valor_total']), Decimal('48.00'))

        self.refri.refresh_from_db()
        self.massa.refresh_from_db()
        self.assertEqual(self.refri.quantidade_estoque, 8)
        self.assertEqual(self.massa.quantidade_atual, 2)

        resp = self.client.get('/api/vendas/do-dia/')
        self.assertEqual(len(resp.data['vendas']), 1)
        self.assertEqual(Decimal(resp.data['total']), Decimal('48.00'))

        resp = self.client.post('/api/caixa/fechar/', {'valor_informado': '150.00', 'valor_pix': '0', 'valor_debito': '0', 'valor_credito': '0'},
                                format='json')
        self.assertEqual(Decimal(resp.data['diferenca']), Decimal('2.00'))
        self.assertIsNone(self.client.get('/api/caixa/').data['sessao_aberta'])

    def test_sangria_e_reforco(self):
        url = '/api/caixa/movimentos/'
        # Sem caixa aberto não dá para movimentar
        self.assertEqual(self.client.post(url, {'tipo': 'reforco', 'valor': '10.00'}, format='json').status_code, 400)

        self.client.post('/api/caixa/abrir/', {'valor_abertura': '100.00'}, format='json')
        self.client.post('/api/vendas/', {'forma_pagamento': 'dinheiro',
                                          'itens': [{'produto_id': self.refri.id, 'quantidade': 1}]}, format='json')
        self.client.post('/api/vendas/', {'forma_pagamento': 'pix',  # Pix não entra na gaveta
                                          'itens': [{'produto_id': self.refri.id, 'quantidade': 1}]}, format='json')

        resp = self.client.get(url)
        self.assertEqual(resp.data['movimentos'], [])
        self.assertEqual(Decimal(resp.data['dinheiro_esperado']), Decimal('106.00'))

        resp = self.client.post(url, {'tipo': 'reforco', 'valor': '20.00', 'descricao': ' Troco '}, format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        self.assertEqual(Decimal(resp.data['dinheiro_esperado']), Decimal('126.00'))
        self.assertEqual(resp.data['movimentos'][0]['descricao'], 'Troco')
        self.assertEqual(resp.data['movimentos'][0]['tipo_display'], 'Reforço')

        resp = self.client.post(url, {'tipo': 'sangria', 'valor': '50.00', 'descricao': 'Gás'}, format='json')
        self.assertEqual(Decimal(resp.data['dinheiro_esperado']), Decimal('76.00'))
        self.assertEqual(len(resp.data['movimentos']), 2)

        # Sangria maior do que o dinheiro na gaveta, valor zero e tipo errado são recusados
        resp = self.client.post(url, {'tipo': 'sangria', 'valor': '76.01'}, format='json')
        self.assertEqual(resp.status_code, 400)
        self.assertIn('R$ 76,00', resp.data['erro'])
        self.assertEqual(self.client.post(url, {'tipo': 'sangria', 'valor': '0'}, format='json').status_code, 400)
        self.assertEqual(self.client.post(url, {'tipo': 'saque', 'valor': '1'}, format='json').status_code, 400)

        # O fechamento leva os movimentos em conta: esperado 76, contado 76 -> diferença 0
        resp = self.client.post('/api/caixa/fechar/', {'valor_informado': '76.00', 'valor_pix': '6.00',
                                                         'valor_debito': '0', 'valor_credito': '0'}, format='json')
        self.assertEqual(Decimal(resp.data['diferenca']), Decimal('0'))

    def vender(self, forma, produto, quantidade):
        resp = self.client.post('/api/vendas/', {'forma_pagamento': forma,
                                                 'itens': [{'produto_id': produto.id, 'quantidade': quantidade}]},
                                format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        return resp.data

    def test_desfazer_sangria_e_reforco(self):
        url = '/api/caixa/movimentos/'
        self.client.post('/api/caixa/abrir/', {'valor_abertura': '100.00'}, format='json')
        sangria = self.client.post(url, {'tipo': 'sangria', 'valor': '30.00'}, format='json').data['movimentos'][0]

        resp = self.client.post(f'{url}{sangria["id"]}/desfazer/')
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(Decimal(resp.data['dinheiro_esperado']), Decimal('100.00'))
        self.assertTrue(resp.data['movimentos'][0]['cancelado'])  # continua na lista, marcado como desfeito
        self.assertEqual(self.client.post(f'{url}{sangria["id"]}/desfazer/').status_code, 400)  # já desfeito

        # Reforço de 50 e sangria de 140: desfazer o reforço deixaria a gaveta negativa
        reforco = self.client.post(url, {'tipo': 'reforco', 'valor': '50.00'}, format='json').data['movimentos'][0]
        self.client.post(url, {'tipo': 'sangria', 'valor': '140.00'}, format='json')
        resp = self.client.post(f'{url}{reforco["id"]}/desfazer/')
        self.assertEqual(resp.status_code, 400)
        self.assertIn('R$ 10,00', resp.data['erro'])

        # Depois de fechado, nada mais pode ser desfeito
        self.client.post('/api/caixa/fechar/', {'valor_informado': '10.00', 'valor_pix': '0', 'valor_debito': '0', 'valor_credito': '0'}, format='json')
        self.assertEqual(self.client.post(f'{url}{reforco["id"]}/desfazer/').status_code, 400)

    def test_cancelar_venda_devolve_estoque(self):
        self.client.post('/api/caixa/abrir/', {'valor_abertura': '10.00'}, format='json')
        refri = self.vender('pix', self.refri, 2)
        pastel = self.vender('dinheiro', self.pastel, 3)
        self.assertTrue(pastel['pode_cancelar'])

        resp = self.client.post(f'/api/vendas/{pastel["id"]}/cancelar/')
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(resp.data['status'], 'cancelada')
        self.assertFalse(resp.data['pode_cancelar'])
        self.massa.refresh_from_db()
        self.assertEqual(self.massa.quantidade_atual, 5)  # os 3 da receita voltaram
        self.assertEqual(self.client.post(f'/api/vendas/{pastel["id"]}/cancelar/').status_code, 400)

        self.client.post(f'/api/vendas/{refri["id"]}/cancelar/')
        self.refri.refresh_from_db()
        self.assertEqual(self.refri.quantidade_estoque, 10)

        # A tela de vendas mostra as duas canceladas, mas o total é zero
        resp = self.client.get('/api/vendas/do-dia/')
        self.assertEqual(len(resp.data['vendas']), 2)
        self.assertEqual(Decimal(resp.data['total']), Decimal('0'))
        self.assertEqual(Decimal(self.client.get('/api/caixa/movimentos/').data['dinheiro_esperado']), Decimal('10.00'))

    def test_cancelar_venda_em_dinheiro_sem_dinheiro_na_gaveta(self):
        self.client.post('/api/caixa/abrir/', {'valor_abertura': '0'}, format='json')
        venda = self.vender('dinheiro', self.refri, 1)  # R$ 6 na gaveta
        self.client.post('/api/caixa/movimentos/', {'tipo': 'sangria', 'valor': '6.00'}, format='json')
        resp = self.client.post(f'/api/vendas/{venda["id"]}/cancelar/')
        self.assertEqual(resp.status_code, 400)
        self.refri.refresh_from_db()
        self.assertEqual(self.refri.quantidade_estoque, 9)  # nada foi devolvido

    def test_historico_de_caixas(self):
        # Caixa 1: abertura 100, venda 12 em dinheiro, 6 no pix, reforço 20, sangria 30 (outra desfeita), contado 100
        self.client.post('/api/caixa/abrir/', {'valor_abertura': '100.00'}, format='json')
        self.vender('dinheiro', self.pastel, 1)
        self.vender('pix', self.refri, 1)
        cancelada = self.vender('dinheiro', self.refri, 1)
        self.client.post(f'/api/vendas/{cancelada["id"]}/cancelar/')
        self.client.post('/api/caixa/movimentos/', {'tipo': 'reforco', 'valor': '20.00'}, format='json')
        self.client.post('/api/caixa/movimentos/', {'tipo': 'sangria', 'valor': '30.00'}, format='json')
        desfeita = self.client.post('/api/caixa/movimentos/', {'tipo': 'sangria', 'valor': '50.00'},
                                    format='json').data['movimentos'][0]
        self.client.post(f'/api/caixa/movimentos/{desfeita["id"]}/desfazer/')
        self.client.post('/api/caixa/fechar/', {'valor_informado': '100.00', 'valor_pix': '6.00',
                                                 'valor_debito': '0', 'valor_credito': '0'}, format='json')
        # Caixa 2: aberto
        self.client.post('/api/caixa/abrir/', {'valor_abertura': '50.00'}, format='json')

        resp = self.client.get('/api/caixas/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual([c['status'] for c in resp.data], ['aberto', 'fechado'])  # mais novo primeiro
        self.assertIsNone(resp.data[0]['resumo']['diferenca'])

        resumo = resp.data[1]['resumo']
        self.assertEqual(resumo['quantidade_vendas'], 2)
        self.assertEqual(resumo['vendas_canceladas'], 1)
        self.assertEqual(Decimal(resumo['total_vendas']), Decimal('18.00'))
        self.assertEqual(Decimal(resumo['vendas_por_forma']['pix']), Decimal('6.00'))
        self.assertEqual(Decimal(resumo['reforcos']), Decimal('20.00'))
        self.assertEqual(Decimal(resumo['sangrias']), Decimal('30.00'))
        self.assertEqual(Decimal(resumo['dinheiro_esperado']), Decimal('102.00'))  # 100 + 12 + 20 - 30
        self.assertEqual(Decimal(resumo['diferenca']), Decimal('-2.00'))           # contou 100: faltou 2

        resp = self.client.get(f'/api/caixas/{resp.data[1]["id"]}/')
        self.assertEqual(len(resp.data['vendas']), 3)
        self.assertEqual(len(resp.data['movimentos']), 3)
        self.assertEqual(self.client.get('/api/caixas/9999/').status_code, 404)

    def test_fechamento_confere_cada_forma_de_pagamento(self):
        # Exemplo: abertura 50; vendas de 12 (dinheiro), 6 (pix), 12 (débito), 6+6 (crédito)
        self.client.post('/api/caixa/abrir/', {'valor_abertura': '50.00'}, format='json')
        self.vender('dinheiro', self.pastel, 1)
        self.vender('pix', self.refri, 1)
        self.vender('debito', self.pastel, 1)
        self.vender('credito', self.refri, 2)

        resumo = self.client.get(f'/api/caixas/{self.client.get("/api/caixa/").data["sessao_aberta"]["id"]}/') \
            .data['sessao']['resumo']
        self.assertEqual(Decimal(resumo['total_esperado']), Decimal('92.00'))  # 50 + 12 + 6 + 12 + 12
        self.assertIsNone(resumo['diferenca'])                                  # caixa ainda aberto
        self.assertFalse(resumo['conferencia_completa'])

        # Faltam 2 no dinheiro, sobra 1 no pix, débito certo, faltam 3 no crédito -> total -4
        resp = self.client.post('/api/caixa/fechar/', {
            'valor_informado': '60.00', 'valor_pix': '7.00', 'valor_debito': '12.00', 'valor_credito': '9.00',
        }, format='json')
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(Decimal(resp.data['diferenca']), Decimal('-4.00'))

        resumo = resp.data['sessao']['resumo']
        self.assertTrue(resumo['conferencia_completa'])
        self.assertEqual(Decimal(resumo['total_informado']), Decimal('88.00'))
        linhas = {linha['forma']: linha for linha in resumo['conferencia']}
        self.assertEqual(Decimal(linhas['dinheiro']['esperado']), Decimal('62.00'))
        self.assertEqual(Decimal(linhas['dinheiro']['diferenca']), Decimal('-2.00'))
        self.assertEqual(Decimal(linhas['pix']['diferenca']), Decimal('1.00'))
        self.assertEqual(Decimal(linhas['debito']['diferenca']), Decimal('0'))
        self.assertEqual(Decimal(linhas['credito']['diferenca']), Decimal('-3.00'))

    def test_fechamento_exige_todas_as_formas(self):
        self.client.post('/api/caixa/abrir/', {'valor_abertura': '50.00'}, format='json')
        resp = self.client.post('/api/caixa/fechar/', {'valor_informado': '50.00'}, format='json')
        self.assertEqual(resp.status_code, 400)
        self.assertIn('valor_pix', resp.data)
        self.assertIsNotNone(self.client.get('/api/caixa/').data['sessao_aberta'])  # continua aberto

    def test_caixa_antigo_conferido_so_pelo_dinheiro(self):
        from vendas.models import CaixaSessao
        sessao = CaixaSessao.objects.create(usuario=self.user, valor_abertura=Decimal('100.00'))
        sessao.fechar_caixa(Decimal('98.00'))  # como era antes: só o dinheiro
        resumo = sessao.resumo()
        self.assertEqual(resumo['diferenca'], Decimal('-2.00'))
        self.assertFalse(resumo['conferencia_completa'])
        self.assertIsNone(next(l for l in resumo['conferencia'] if l['forma'] == 'pix')['diferenca'])

    def test_venda_a_prazo_fica_fora_do_caixa(self):
        from clientes.models import Cliente
        maria = Cliente.objects.create(nome='Maria')
        self.client.post('/api/caixa/abrir/', {'valor_abertura': '100.00'}, format='json')
        self.vender('dinheiro', self.refri, 1)  # 6 na gaveta

        # Sem cliente não pode
        resp = self.client.post('/api/vendas/', {'forma_pagamento': 'prazo',
                                                 'itens': [{'produto_id': self.pastel.id, 'quantidade': 2}]},
                                format='json')
        self.assertEqual(resp.status_code, 400)
        self.assertIn('cliente', str(resp.data['erro']))

        resp = self.client.post('/api/vendas/', {'forma_pagamento': 'prazo', 'cliente_id': maria.id,
                                                 'itens': [{'produto_id': self.pastel.id, 'quantidade': 2}]},
                                format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        self.assertEqual(resp.data['forma_pagamento_display'], 'Venda à prazo')
        self.massa.refresh_from_db()
        self.assertEqual(self.massa.quantidade_atual, 3)  # baixa o estoque normalmente

        sessao_id = self.client.get('/api/caixa/').data['sessao_aberta']['id']
        resumo = self.client.get(f'/api/caixas/{sessao_id}/').data['sessao']['resumo']
        self.assertEqual(Decimal(resumo['total_vendas']), Decimal('30.00'))     # é venda: 6 + 24
        self.assertEqual(Decimal(resumo['vendas_a_prazo']), Decimal('24.00'))
        self.assertEqual(Decimal(resumo['dinheiro_esperado']), Decimal('106.00'))  # gaveta não muda
        self.assertEqual(Decimal(resumo['total_esperado']), Decimal('106.00'))     # caixa não conta o prazo
        self.assertNotIn('prazo', [linha['forma'] for linha in resumo['conferencia']])

        # Fecha batendo certinho sem informar nada da venda à prazo
        resp = self.client.post('/api/caixa/fechar/', {'valor_informado': '106.00', 'valor_pix': '0',
                                                       'valor_debito': '0', 'valor_credito': '0'}, format='json')
        self.assertEqual(Decimal(resp.data['diferenca']), Decimal('0'))
        self.assertTrue(resp.data['sessao']['resumo']['conferencia_completa'])

    def test_vendas_de_um_dia_qualquer(self):
        from datetime import datetime, timedelta
        from zoneinfo import ZoneInfo

        from vendas.models import CaixaSessao

        brasilia = ZoneInfo('America/Sao_Paulo')
        # Caixa já fechado, de outro dia
        sessao = CaixaSessao.objects.create(usuario=self.user, valor_abertura=0, status='fechado')

        def venda_em(quando, valor, status='finalizada'):
            venda = Venda.objects.create(caixa_sessao=sessao, forma_pagamento='pix', valor_total=valor, status=status)
            Venda.objects.filter(pk=venda.pk).update(data_hora=quando)  # data_hora é automática; trocamos depois

        dia = datetime(2026, 11, 3, tzinfo=brasilia)
        venda_em(dia + timedelta(hours=10), '10.00')
        venda_em(dia + timedelta(hours=22, minutes=30), '5.00')   # 22h30 em Brasília = dia seguinte em UTC
        venda_em(dia + timedelta(hours=11), '99.00', status='cancelada')
        venda_em(dia + timedelta(days=1, hours=9), '7.00')        # outro dia

        resp = self.client.get('/api/vendas/do-dia/', {'data': '2026-11-03'})
        self.assertEqual(resp.status_code, 200)
        # A cancelada vem na lista (a tela mostra riscada), mas fica fora do total
        self.assertEqual(len(resp.data['vendas']), 3)
        self.assertEqual(Decimal(resp.data['total']), Decimal('15.00'))
        self.assertFalse(any(v['pode_cancelar'] for v in resp.data['vendas']))  # caixa fechado

        # Funciona mesmo sem caixa aberto
        self.assertEqual(len(self.client.get('/api/vendas/do-dia/', {'data': '2026-11-04'}).data['vendas']), 1)
        self.assertEqual(self.client.get('/api/vendas/do-dia/', {'data': '03/11/2026'}).status_code, 400)
        self.assertEqual(self.client.get('/api/vendas/do-dia/').status_code, 400)  # sem data e sem caixa

    def test_venda_com_e_sem_cliente(self):
        from clientes.models import Cliente
        maria = Cliente.objects.create(nome='Maria')
        self.client.post('/api/caixa/abrir/', {'valor_abertura': '0'}, format='json')

        resp = self.client.post('/api/vendas/', {
            'forma_pagamento': 'pix', 'cliente_id': maria.id,
            'itens': [{'produto_id': self.refri.id, 'quantidade': 1}],
        }, format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        self.assertEqual(resp.data['cliente'], maria.id)
        self.assertEqual(resp.data['cliente_nome'], 'Maria')
        venda_id = resp.data['id']

        resp = self.client.post('/api/vendas/', {
            'forma_pagamento': 'pix', 'cliente_id': None,
            'itens': [{'produto_id': self.refri.id, 'quantidade': 1}],
        }, format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        self.assertIsNone(resp.data['cliente_nome'])

        # Cliente que não existe é recusado
        resp = self.client.post('/api/vendas/', {
            'forma_pagamento': 'pix', 'cliente_id': 999,
            'itens': [{'produto_id': self.refri.id, 'quantidade': 1}],
        }, format='json')
        self.assertEqual(resp.status_code, 400)

        # Compras do cliente: só a venda dele, com o total
        resp = self.client.get(f'/api/clientes/{maria.id}/vendas/')
        self.assertEqual([v['id'] for v in resp.data['vendas']], [venda_id])
        self.assertEqual(Decimal(resp.data['total']), Decimal('6.00'))
        self.assertEqual(self.client.get('/api/clientes/999/vendas/').status_code, 404)

        # Excluir o cliente apaga as vendas dele junto; a venda sem cliente fica
        self.client.delete(f'/api/clientes/{maria.id}/')
        self.assertFalse(Venda.objects.filter(id=venda_id).exists())
        self.assertEqual(Venda.objects.count(), 1)

    def test_estoque_insuficiente_nao_salva_nada(self):
        self.client.post('/api/caixa/abrir/', {'valor_abertura': '0'}, format='json')
        resp = self.client.post('/api/vendas/', {
            'forma_pagamento': 'pix',
            'itens': [{'produto_id': self.pastel.id, 'quantidade': 6}],
        }, format='json')
        self.assertEqual(resp.status_code, 400)
        self.assertIn('Massa', resp.data['erro'])
        self.assertEqual(Venda.objects.count(), 0)
        self.massa.refresh_from_db()
        self.assertEqual(self.massa.quantidade_atual, 5)


class ClientesApiTests(APITestCase):
    def setUp(self):
        User.objects.create_user('caixa', password='senha123')
        resp = self.client.post('/api/login/', {'username': 'caixa', 'password': 'senha123'})
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + resp.data['token'])

    def test_cadastrar_buscar_alterar_excluir(self):
        resp = self.client.post('/api/clientes/', {
            'nome': '  Maria Souza ', 'telefone': '(11) 98888-7777',
            'endereco': 'Rua das Flores, 10', 'observacoes': 'Sem cebola',
        }, format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        self.assertEqual(resp.data['nome'], 'Maria Souza')
        cliente_id = resp.data['id']
        self.client.post('/api/clientes/', {'nome': 'João'}, format='json')

        self.assertEqual([c['nome'] for c in self.client.get('/api/clientes/').data], ['João', 'Maria Souza'])
        self.assertEqual([c['nome'] for c in self.client.get('/api/clientes/', {'busca': '98888'}).data],
                         ['Maria Souza'])

        resp = self.client.put(f'/api/clientes/{cliente_id}/', {
            'nome': 'Maria Souza', 'telefone': '', 'endereco': 'Rua Nova, 5', 'observacoes': '',
        }, format='json')
        self.assertEqual(resp.data['endereco'], 'Rua Nova, 5')

        self.assertEqual(self.client.delete(f'/api/clientes/{cliente_id}/').status_code, 204)
        self.assertEqual(len(self.client.get('/api/clientes/').data), 1)

    def test_nome_obrigatorio(self):
        resp = self.client.post('/api/clientes/', {'nome': '   '}, format='json')
        self.assertEqual(resp.status_code, 400)
        self.assertIn('nome', resp.data)
