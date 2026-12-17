#Requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [System.Net.IPAddress]$ServerIP,
    [ValidatePattern('^(?=.{1,253}$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$')]
    [string]$HostName = 'informes.multisoft',
    [Parameter(Mandatory = $true)]
    [string]$CertificatePath,
    [string]$OutputPath
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
if (-not $OutputPath) { $OutputPath = Join-Path $repo 'output\installers\Instalar-acceso-Multisoft.exe' }
$OutputPath = [IO.Path]::GetFullPath($OutputPath)
$certificateFile = (Resolve-Path -LiteralPath $CertificatePath).Path
$certificate = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($certificateFile)
if ($certificate.HasPrivateKey) { throw 'El paquete debe incluir solo la CA publica, nunca claves privadas.' }
$constraints = @($certificate.Extensions | Where-Object { $_.Oid.Value -eq '2.5.29.19' })
if ($constraints.Count -ne 1 -or -not $constraints[0].CertificateAuthority) { throw 'La CA debe tener una unica extension Basic Constraints con CA:TRUE.' }
if ($certificate.NotAfter -le (Get-Date) -or $certificate.NotBefore -gt (Get-Date)) { throw 'La CA no esta vigente.' }
$compiler = Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) { $compiler = Join-Path $env:windir 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (-not (Test-Path -LiteralPath $compiler)) { throw 'Se requiere .NET Framework 4.5 o superior para compilar el instalador.' }
$destination = Split-Path $OutputPath -Parent
New-Item -ItemType Directory -Force -Path $destination | Out-Null
$configPath = Join-Path $destination ('client-' + [guid]::NewGuid().ToString('N') + '.config')
try {
    [IO.File]::WriteAllText($configPath, $HostName.ToLowerInvariant() + "`n" + $ServerIP.ToString(), (New-Object Text.UTF8Encoding($false)))
    $arguments = @(
        '/nologo', '/target:winexe', '/platform:anycpu', '/optimize+', '/codepage:65001',
        ('/out:' + $OutputPath),
        ('/win32manifest:' + (Join-Path $PSScriptRoot 'gui\app.manifest')),
        '/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll', '/reference:System.Core.dll',
        ('/resource:' + $configPath + ',client.config'),
        ('/resource:' + $certificateFile + ',root.crt'),
        ('/resource:' + (Join-Path $PSScriptRoot 'Install-MultisoftAccess.ps1') + ',Install-MultisoftAccess.ps1'),
        ('/resource:' + (Join-Path $PSScriptRoot 'MultisoftHosts.ps1') + ',MultisoftHosts.ps1'),
        (Join-Path $PSScriptRoot 'gui\AccessInstaller.cs')
    )
    & $compiler @arguments
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo compilar el instalador.' }
} finally {
    Remove-Item -LiteralPath $configPath -ErrorAction SilentlyContinue
    $certificate.Dispose()
}
Write-Host "Instalador listo: $OutputPath"
Write-Host 'Distribuir solamente este EXE. No requiere copiar certificados ni scripts aparte.'
Get-FileHash -LiteralPath $OutputPath -Algorithm SHA256
