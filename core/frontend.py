"""
Entrega o frontend Angular já compilado (pasta frontend/dist/frontend/browser).

Assim o Django sozinho serve tudo: a API em /api/, o admin em /admin/ e,
em qualquer outro endereço, o sistema em Angular.
"""
import mimetypes
from pathlib import Path

from django.conf import settings
from django.core.exceptions import SuspiciousFileOperation
from django.http import FileResponse, HttpResponse
from django.utils._os import safe_join

# No Windows, o registro às vezes diz que .js é "text/plain", e o navegador se
# recusa a rodar o script. Aqui garantimos os tipos certos.
mimetypes.add_type('text/javascript', '.js')
mimetypes.add_type('text/css', '.css')


def servir_frontend(request, caminho=''):
    pasta = settings.FRONTEND_DIR

    if caminho:
        try:
            # safe_join impede pedidos como "../../core/settings.py" de sair da pasta
            arquivo = Path(safe_join(pasta, caminho))
        except (SuspiciousFileOperation, ValueError):
            arquivo = None
        if arquivo and arquivo.is_file():
            return FileResponse(open(arquivo, 'rb'))

    # Endereços como /caixa ou /fechamento não são arquivos: são telas do Angular.
    # Para eles devolvemos o index.html, e o Angular escolhe a tela pela rota.
    index = pasta / 'index.html'
    if not index.is_file():
        return HttpResponse(
            '<h1>Frontend não encontrado</h1>'
            '<p>Gere o Angular com <code>npm run build</code> dentro da pasta <code>frontend</code> '
            '(ou use o <code>iniciar.bat</code>).</p>',
            status=503,
        )
    resposta = FileResponse(open(index, 'rb'), content_type='text/html; charset=utf-8')
    # O index.html nunca deve ficar guardado no navegador, para sempre pegar a versão mais nova
    resposta['Cache-Control'] = 'no-cache'
    return resposta
