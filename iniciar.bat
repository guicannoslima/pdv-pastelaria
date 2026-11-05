@echo off
chcp 65001 >nul
rem ============================================================
rem  Inicia o PDV Pastelaria Cannos com um único comando.
rem  1. Prepara o frontend Angular (gera a versão pronta)
rem  2. Atualiza o banco de dados, se houver novidades
rem  3. Liga o Django, que entrega a API e as telas
rem ============================================================

cd /d "%~dp0"
set NG_CLI_ANALYTICS=false

echo.
echo [1/3] Preparando as telas (Angular)...
cd frontend
if not exist node_modules (
    echo Instalando as bibliotecas do Angular pela primeira vez...
    call npm install
    if errorlevel 1 goto erro
)
call npm run build
if errorlevel 1 goto erro
cd ..

echo.
echo [2/3] Atualizando o banco de dados...
venv\Scripts\python.exe manage.py migrate
if errorlevel 1 goto erro

echo.
echo [3/3] Ligando o sistema em http://127.0.0.1:8000/
echo Para desligar, feche esta janela ou aperte Ctrl+C.
echo.
rem Abre o navegador alguns segundos depois, quando o servidor já estiver no ar
start "" /b cmd /c "timeout /t 3 >nul & start http://127.0.0.1:8000/"
venv\Scripts\python.exe manage.py runserver
goto fim

:erro
echo.
echo Algo deu errado. Leia as mensagens acima.
pause

:fim
