import { execFile } from "node:child_process";

/**
 * Fecha navegadores que ficaram abertos com a pasta de sessão deste serviço
 * (queda do serviço, atualização, Chrome que se reabriu sozinho). Enquanto um
 * deles segura a pasta, nenhum outro abre. O navegador do dia a dia usa outra
 * pasta e não é tocado.
 */
export function closeStuckBrowsers(sessionDir) {
  if (process.platform !== "win32") return Promise.resolve(0);
  const script = `
    $n = 0
    Get-CimInstance Win32_Process -Filter "Name='chrome.exe' OR Name='msedge.exe'" |
      Where-Object { $_.CommandLine -and $_.CommandLine.Replace('/', '\\').IndexOf($env:WA_SESSION_DIR, [StringComparison]::OrdinalIgnoreCase) -ge 0 } |
      ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue; $n++ }
    if ($n) { Start-Sleep -Milliseconds 1500 }
    $n`;
  return new Promise((resolve) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", script],
      { windowsHide: true, timeout: 30_000, env: { ...process.env, WA_SESSION_DIR: sessionDir.replaceAll("/", "\\") } },
      (err, stdout) => resolve(err ? 0 : Number(stdout.trim()) || 0),
    );
  });
}
