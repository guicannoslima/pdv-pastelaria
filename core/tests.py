import tempfile
from pathlib import Path

from django.test import RequestFactory, TestCase, override_settings

from .frontend import servir_frontend


class ServirFrontendTests(TestCase):
    """O Django deve entregar o Angular compilado em qualquer endereço que não seja admin/api/antigo."""

    def setUp(self):
        self.pasta_tmp = tempfile.TemporaryDirectory()
        self.pasta = Path(self.pasta_tmp.name)
        (self.pasta / 'index.html').write_text('<app-root></app-root>', encoding='utf-8')
        (self.pasta / 'main-ABC.js').write_text('console.log(1)', encoding='utf-8')
        self.addCleanup(self.pasta_tmp.cleanup)

    def conteudo(self, resposta):
        return b''.join(resposta.streaming_content).decode()

    def test_raiz_e_rotas_do_angular_devolvem_index(self):
        with override_settings(FRONTEND_DIR=self.pasta):
            for endereco in ['/', '/caixa', '/controle-caixa', '/controle-caixa/fechar', '/vendas-do-dia']:
                resposta = self.client.get(endereco)
                self.assertEqual(resposta.status_code, 200, endereco)
                self.assertIn('app-root', self.conteudo(resposta))
                self.assertEqual(resposta['Cache-Control'], 'no-cache')

    def test_arquivo_js_com_tipo_certo(self):
        with override_settings(FRONTEND_DIR=self.pasta):
            resposta = self.client.get('/main-ABC.js')
            self.assertEqual(resposta.status_code, 200)
            self.assertTrue(resposta['Content-Type'].startswith('text/javascript'))
            self.assertEqual(self.conteudo(resposta), 'console.log(1)')

    def test_nao_deixa_sair_da_pasta(self):
        # Chamamos a view direto, porque o próprio Django já barra "../" na URL antes de chegar nela
        with override_settings(FRONTEND_DIR=self.pasta):
            pedido = RequestFactory().get('/')
            resposta = servir_frontend(pedido, '../../core/settings.py')
            self.assertNotIn('SECRET_KEY', self.conteudo(resposta))
            self.assertIn('app-root', self.conteudo(servir_frontend(pedido, '..\\..\\manage.py')))

    def test_aviso_quando_nao_foi_compilado(self):
        with override_settings(FRONTEND_DIR=self.pasta / 'nao-existe'):
            resposta = self.client.get('/caixa')
            self.assertEqual(resposta.status_code, 503)
            self.assertIn('npm run build', resposta.content.decode())

    def test_api_e_telas_antigas_continuam_funcionando(self):
        with override_settings(FRONTEND_DIR=self.pasta):
            self.assertEqual(self.client.get('/api/produtos/').status_code, 401)  # pede login
            self.assertEqual(self.client.get('/antigo/produtos/').status_code, 200)
