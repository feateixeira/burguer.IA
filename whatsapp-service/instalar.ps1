# Instala o serviço de WhatsApp do Burguer.IA neste PC e faz ele abrir junto com o Windows.
# Uso: clique com o botão direito > "Executar com o PowerShell"
#      ou: powershell -ExecutionPolicy Bypass -File instalar.ps1

$ErrorActionPreference = "Stop"
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $dir
$taskName = "Burguer.IA WhatsApp"

Write-Host "== Serviço de WhatsApp do Burguer.IA ==" -ForegroundColor Green

# 1. Node.js
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    Write-Host "Node.js não encontrado. Instale a versão LTS em https://nodejs.org e rode este instalador de novo." -ForegroundColor Red
    Read-Host "Enter para sair"; exit 1
}
$major = [int]((node -v).TrimStart("v").Split(".")[0])
if ($major -lt 20) {
    Write-Host "Node.js $(node -v) é antigo. Instale a versão LTS (20 ou mais nova) em https://nodejs.org." -ForegroundColor Red
    Read-Host "Enter para sair"; exit 1
}

# 2. Navegador (usa o Chrome ou Edge já instalado; não baixa outro)
$browsers = @(
    "C:\Program Files\Google\Chrome\Application\chrome.exe",
    "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
)
if (-not ($browsers | Where-Object { Test-Path $_ })) {
    Write-Host "Nem Chrome nem Edge encontrados. Instale o Google Chrome e rode de novo." -ForegroundColor Red
    Read-Host "Enter para sair"; exit 1
}

# 3. Atualização: fecha a versão anterior antes de trocar os arquivos
Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
# Para o que estiver aberto: primeiro o laço que reabre, depois o serviço e o navegador dele
Get-CimInstance Win32_Process -Filter "Name='wscript.exe'" |
  Where-Object { $_.CommandLine -like "*iniciar-oculto.vbs*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Where-Object { $_.CommandLine -like "*src\index.js*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Get-CimInstance Win32_Process -Filter "Name='chrome.exe' OR Name='msedge.exe'" |
  Where-Object { $_.CommandLine -like "*.wwebjs_auth*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

# 4. Dependências
Write-Host "Instalando dependências (pode levar 1-2 minutos)..."
$env:PUPPETEER_SKIP_DOWNLOAD = "1"
npm install --omit=dev --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw "npm install falhou" }

# 5. Configuração (cria config.json com uma chave nova, se ainda não existir)
node --input-type=module -e "import('./src/config.js').then(m => m.loadConfig(process.cwd()))"
$cfg = Get-Content (Join-Path $dir "config.json") -Raw | ConvertFrom-Json

# 6. Abrir junto com o Windows (tarefa agendada no logon, sem janela, reinicia se cair)
$vbs = Join-Path $dir "iniciar-oculto.vbs"
$action = New-ScheduledTaskAction -Execute "wscript.exe" -Argument "`"$vbs`"" -WorkingDirectory $dir
$trigger = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -StartWhenAvailable
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings `
    -Description "Envia mensagens de WhatsApp para o Burguer.IA" -Force | Out-Null

Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
Start-ScheduledTask -TaskName $taskName

Write-Host ""
Write-Host "Pronto! O serviço está rodando e vai abrir sozinho quando o Windows ligar." -ForegroundColor Green
Write-Host "Próximo passo: no Burguer.IA, abra o menu WhatsApp e cole a chave abaixo:"
Write-Host ""
Write-Host "   $($cfg.token)" -ForegroundColor Yellow
Write-Host ""
Write-Host "Depois escaneie o QR Code com o celular da loja."
Write-Host "Para ver a chave e o QR de novo: http://localhost:$($cfg.port)"
Start-Sleep -Seconds 3
Start-Process "http://localhost:$($cfg.port)"
Read-Host "Enter para fechar"
