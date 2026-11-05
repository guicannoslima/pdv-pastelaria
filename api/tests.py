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

        resp = self.client.post('/api/caixa/fechar/', {'valor_informado': '150.00'}, format='json')
        self.assertEqual(Decimal(resp.data['diferenca']), Decimal('2.00'))
        self.assertIsNone(self.client.get('/api/caixa/').data['sessao_aberta'])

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
        self.assertEqual(len(resp.data['vendas']), 2)
        self.assertEqual(Decimal(resp.data['total']), Decimal('15.00'))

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
