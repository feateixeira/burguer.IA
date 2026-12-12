@echo off
rem Abre o serviço com janela, para ver os avisos. Se disser que a porta já está em uso,
rem o serviço já está rodando escondido (tudo certo).
cd /d "%~dp0"
node src\index.js
pause
