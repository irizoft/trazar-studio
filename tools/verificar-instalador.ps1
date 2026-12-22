param(
  [Parameter(Mandatory=$true)][string]$Installer,
  [Parameter(Mandatory=$true)][string]$Report
)
# Prueba visible del asistente en una VM limpia de GitHub Actions.
# No pulsa Instalar, no altera SmartScreen ni políticas del sistema.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class TrazarInstallerWindows {
    private delegate bool EnumProc(IntPtr hwnd, IntPtr lparam);
    [DllImport("user32.dll")] private static extern bool EnumWindows(EnumProc callback, IntPtr lparam);
    [DllImport("user32.dll")] private static extern bool EnumChildWindows(IntPtr hwnd, EnumProc callback, IntPtr lparam);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] private static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int max);
    [DllImport("user32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    private static extern IntPtr SendMessageTimeout(IntPtr hwnd, uint msg, IntPtr wParam, StringBuilder lParam, uint flags, uint timeout, out IntPtr result);
    private static string Caption(IntPtr hwnd) {
      StringBuilder text = new StringBuilder(2048);
      IntPtr result;
      if (SendMessageTimeout(hwnd, 0x000D, (IntPtr)text.Capacity, text, 2, 250, out result) == IntPtr.Zero)
        GetWindowText(hwnd, text, text.Capacity);
      return text.ToString();
    }
    public static string[] Texts(uint pid) {
      List<string> values = new List<string>();
      EnumWindows(delegate(IntPtr hwnd, IntPtr _) {
        uint actual; GetWindowThreadProcessId(hwnd, out actual);
        if (actual != pid || !IsWindowVisible(hwnd)) return true;
        values.Add(Caption(hwnd));
        EnumChildWindows(hwnd, delegate(IntPtr child, IntPtr __) {
          if (IsWindowVisible(child)) values.Add(Caption(child));
          return true;
        }, IntPtr.Zero);
        return true;
      }, IntPtr.Zero);
      return values.ToArray();
    }
}
'@
$exe = (Resolve-Path $Installer).Path
# Comprobar antes de abrir; el resultado no equivale a reputación SmartScreen.
$signature = Get-AuthenticodeSignature -LiteralPath $exe
if ($signature.Status -notin @('Valid','NotSigned')) { throw "Firma del instalador no válida: $($signature.Status)" }
$proc = Start-Process -FilePath $exe -PassThru
$seen = @()
$languageOK = $false
try {
  $deadline = [DateTime]::UtcNow.AddSeconds(55)
  while ([DateTime]::UtcNow -lt $deadline) {
    $proc.Refresh()
    if ($proc.HasExited) { throw "El asistente terminó antes de mostrar la pantalla" }
    $seen = @([TrazarInstallerWindows]::Texts([uint32]$proc.Id) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
    $combined = ($seen -join ' ').Replace('&','')
    # El asistente de instalación por usuario es la pantalla reportada por el usuario.
    $hasOptions = $combined -match 'Elegir opciones de instalaci[oó]n'
    $hasQuestion = $combined -match 'Para qui[eé]n se instalar[aá] esta aplicaci[oó]n'
    $hasSpanishButton = $combined -match 'Siguiente|Instalar'
    $hasEnglish = $combined -match 'Choose Installation Options|Who should this application be installed for|Only for me|\bNext\b'
    if ($hasEnglish) { throw 'La interfaz del instalador contiene textos en inglés' }
    if ($hasOptions -and $hasQuestion -and $hasSpanishButton) { $languageOK = $true; break }
    Start-Sleep -Milliseconds 500
  }
  if (-not $languageOK) {
    Write-Host ("Textos visibles en runner: " + ($seen -join ' | '))
    throw 'No se pudo verificar la pantalla real del asistente en castellano.'
  }
  $result = [ordered]@{
    ok = $true
    language = 'es-ES'
    firstScreenVerified = $true
    chooseInstallationOptionsSpanish = $hasOptions
    questionSpanish = $hasQuestion
    navigationSpanish = $hasSpanishButton
    englishDetected = $false
    signatureStatus = [string]$signature.Status
    signedPublisher = if ($signature.SignerCertificate) { $signature.SignerCertificate.Subject } else { $null }
    smartScreenReputationVerified = $false
    installedOnUserPC = $false
  }
  $result | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $Report -Encoding UTF8
  $result | ConvertTo-Json -Depth 4 | Write-Host
} finally {
  # Esta prueba no instala ni interactúa con un equipo de usuario.
  if (-not $proc.HasExited) {
    $null = $proc.CloseMainWindow()
    if (-not $proc.WaitForExit(2500)) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
  }
}
