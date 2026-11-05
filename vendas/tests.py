from io import StringIO

from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import TestCase

from clientes.models import Cliente
from produtos.models import Produto
from vendas.models import CaixaSessao, Venda


class DadosTesteTests(TestCase):
    def rodar(self):
        call_command('dados_teste', '--sim', stdout=StringIO())

    def test_mantem_usuarios_e_recria_os_dados(self):
        usuario = User.objects.create_superuser('guilherme', password='minha-senha')
        Cliente.objects.create(nome='Cliente antigo')

        self.rodar()
        self.rodar()  # rodar duas vezes não duplica nada

        self.assertEqual(list(User.objects.values_list('username', flat=True)), ['guilherme'])
        usuario.refresh_from_db()
        self.assertTrue(usuario.check_password('minha-senha'))

        self.assertFalse(Cliente.objects.filter(nome='Cliente antigo').exists())
        self.assertEqual(Cliente.objects.count(), 12)
        self.assertTrue(Produto.objects.filter(nome='Coca-Cola lata 350ml').exists())
        self.assertEqual(CaixaSessao.objects.filter(status='aberto').count(), 1)
        self.assertTrue(Venda.objects.filter(cliente__isnull=False).exists())
        self.assertTrue(Venda.objects.filter(cliente__isnull=True).exists())
        self.assertEqual(Produto.objects.get(nome='Sprite lata 350ml').quantidade_estoque, 3)

    def test_cria_login_de_teste_se_nao_houver_usuario(self):
        self.rodar()
        usuario = User.objects.get()
        self.assertEqual(usuario.username, 'teste')
        self.assertTrue(usuario.check_password('teste123'))
