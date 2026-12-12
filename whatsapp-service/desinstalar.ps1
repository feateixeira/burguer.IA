# Para o serviço e remove a abertura automática. Não apaga a pasta nem a sessão do WhatsApp.
$taskName = "Burguer.IA WhatsApp"
Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
# primeiro o laço que reabre, depois o node
Get-CimInstance Win32_Process -Filter "Name='wscript.exe'" |
  Where-Object { $_.CommandLine -like "*iniciar-oculto.vbs*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Where-Object { $_.CommandLine -like "*src\index.js*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Write-Host "Serviço de WhatsApp parado e removido da inicialização."
