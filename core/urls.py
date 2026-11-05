from django.contrib import admin
from django.urls import include, path, re_path

from .frontend import servir_frontend

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('api.urls')),
    # Telas antigas do Django (feitas com templates). Ficam aqui até serem desligadas.
    path('antigo/', include('vendas.urls')),
    # Todo o resto é o frontend Angular. Precisa ser a ÚLTIMA rota.
    re_path(r'^(?P<caminho>.*)$', servir_frontend, name='frontend'),
]
