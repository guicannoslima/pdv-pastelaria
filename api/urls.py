from django.urls import path

from . import views

urlpatterns = [
    path('login/', views.login, name='api_login'),
    path('produtos/', views.listar_produtos, name='api_produtos'),
    path('clientes/', views.ClientesLista.as_view(), name='api_clientes'),
    path('clientes/<int:pk>/', views.ClienteDetalhe.as_view(), name='api_cliente'),
    path('clientes/<int:pk>/vendas/', views.vendas_do_cliente, name='api_vendas_do_cliente'),
    path('caixa/', views.caixa_atual, name='api_caixa'),
    path('caixa/abrir/', views.abrir_caixa, name='api_abrir_caixa'),
    path('caixa/fechar/', views.fechar_caixa, name='api_fechar_caixa'),
    path('caixa/movimentos/', views.movimentos_caixa, name='api_movimentos_caixa'),
    path('caixa/movimentos/<int:pk>/desfazer/', views.desfazer_movimento, name='api_desfazer_movimento'),
    path('caixas/', views.listar_caixas, name='api_caixas'),
    path('caixas/<int:pk>/', views.detalhe_caixa, name='api_caixa_detalhe'),
    path('vendas/', views.criar_venda, name='api_criar_venda'),
    path('vendas/do-dia/', views.vendas_do_dia, name='api_vendas_do_dia'),
    path('vendas/<int:pk>/cancelar/', views.cancelar_venda, name='api_cancelar_venda'),
]
