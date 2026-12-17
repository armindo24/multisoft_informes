#Requires -Version 5.1
#Requires -RunAsAdministrator
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory = $true)]
    [System.Net.IPAddress]$ServerIP,
    [ValidatePattern('^(?=.{1,253}$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$')]
    [string]$HostName = 'informes.multisoft',
    [string]$CertificatePath,
    [switch]$CreateShortcut,
    [switch]$AllUsersShortcut
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'MultisoftHosts.ps1')
$certificate = $null
if ($CertificatePath) {
    $certificateFile = (Resolve-Path -LiteralPath $CertificatePath).Path
    $certificate = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($certificateFile)
    if ($certificate.HasPrivateKey) { throw 'Use solamente el certificado publico de la CA, nunca una clave privada.' }
    $basicConstraints = $certificate.Extensions | Where-Object { $_.Oid.Value -eq '2.5.29.19' }
    if (-not $basicConstraints -or -not $basicConstraints.CertificateAuthority) { throw 'El archivo no es un certificado de autoridad certificadora.' }
    if ($certificate.NotAfter -le (Get-Date) -or $certificate.NotBefore -gt (Get-Date)) { throw 'El certificado raiz no esta vigente.' }
}

$hostsFile = Join-Path $env:windir 'System32\drivers\etc\hosts'
$content = Get-Content -LiteralPath $hostsFile
$updated = @(Get-MultisoftHostsContent -Lines $content -ServerIP $ServerIP.ToString() -HostName $HostName)
if ($PSCmdlet.ShouldProcess($hostsFile, "Registrar $HostName con IP $ServerIP")) {
    $backup = $hostsFile + '.multisoft-' + (Get-Date -Format 'yyyyMMdd-HHmmss-ffff') + '.bak'
    Copy-Item -LiteralPath $hostsFile -Destination $backup
    # Conservar otras entradas, comentarios y permisos del archivo existente.
    Set-Content -LiteralPath $hostsFile -Value $updated -Encoding UTF8
    Write-Host "Copia de seguridad: $backup"
    Clear-DnsClientCache
}
if ($certificate -and $PSCmdlet.ShouldProcess('Certificados raiz del equipo', "Confiar en CA $($certificate.Subject), huella $($certificate.Thumbprint)")) {
    Import-Certificate -FilePath $certificateFile -CertStoreLocation Cert:\LocalMachine\Root | Out-Null
}
$url = 'https://' + $HostName.ToLowerInvariant() + '/login'
if ($CreateShortcut -and $PSCmdlet.ShouldProcess('Escritorio del usuario actual', 'Crear acceso Multisoft Informes')) {
    $desktopFolder = if ($AllUsersShortcut) { [Environment]::GetFolderPath('CommonDesktopDirectory') } else { [Environment]::GetFolderPath('Desktop') }
    $shortcutPath = Join-Path $desktopFolder 'Multisoft - Informes Gerenciales.url'
    Set-Content -LiteralPath $shortcutPath -Encoding ASCII -Value @('[InternetShortcut]', ('URL=' + $url))
}
Write-Host "Direccion: $url"
if (-not $CertificatePath) {
    Write-Host 'Nombre preparado. Para HTTPS sin advertencias, instale la CA del servidor con -CertificatePath o mediante la politica de la organizacion.'
}
Write-Host 'Nginx y el certificado del servidor deben estar activos en Linux. Este instalador no cambia el servidor.'
