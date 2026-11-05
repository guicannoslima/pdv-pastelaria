from django.urls import path
from . import views

urlpatterns = [
    path('', views.home_view, name='home'),
    path('produtos/', views.lista_produtos, name='lista_produtos'),
    path('caixa/', views.caixa_view, name='caixa'),
    path('adicionar_item/', views.adicionar_item, name='adicionar_item'),
    path('finalizar_venda/', views.finalizar_venda_view, name='finalizar_venda'),
    path('limpar_carrinho/', views.limpar_carrinho, name='limpar_carrinho'),
    path('abrir_caixa/', views.abrir_caixa, name='abrir_caixa'),
    path('fechar_caixa/', views.fechar_caixa_view, name='fechar_caixa'),
    path('vendas_do_dia/', views.vendas_do_dia_view, name='vendas_do_dia'),
]
