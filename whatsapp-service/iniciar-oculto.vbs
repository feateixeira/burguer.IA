' Abre o serviço sem janela e reabre se ele fechar sozinho.
' Usado pela tarefa agendada "Burguer.IA WhatsApp" (criada pelo instalar.ps1).
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = fso.GetParentFolderName(WScript.ScriptFullName)
Do
  sh.Run "node src\index.js", 0, True
  WScript.Sleep 10000
Loop
