# Acceso local desde Windows

Permite usar `https://informes.multisoft/login` sin cPanel ni dominio publico. Se ejecuta una vez en cada PC cliente, con permisos de administrador. No requiere cambiar el DNS del router. Al cambiar la IP del servidor, volver a ejecutarlo con la IP nueva.

## Servidor Linux

Preparar Nginx y el certificado interno segun [HTTPS-CLIENTES.md](../HTTPS-CLIENTES.md). Usar `--hostname informes.multisoft`, no el dominio publico `informes.multisoft.com.py`. Si Nginx se configuro previamente para otro nombre, instalar la configuracion generada para `informes.multisoft` y comprobar `nginx -t` antes de recargar.

El instalador Windows no configura Linux. El certificado de servidor debe incluir `informes.multisoft` y estar firmado por la CA que se instala en los equipos.

## Equipo Windows

Copiar esta carpeta completa (ambos archivos .ps1) y solamente el certificado publico `/root/multisoft-certificados/multisoft-root.crt` desde el servidor. Nunca copiar `root.key` o `server.key` a los clientes. Comprobar con el administrador que se trata del certificado de la instalacion correcta.

Abrir PowerShell como administrador en la carpeta copiada y ejecutar:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-MultisoftAccess.ps1 -ServerIP 192.168.1.74 -CertificatePath .\multisoft-root.crt -CreateShortcut
```

El cambio de politica aplica a ese proceso, no modifica permanentemente la politica del equipo. Se guarda una copia del archivo hosts, se actualiza solamente el nombre solicitado, se limpia la cache DNS, se instala la raiz y se crea un acceso directo en el escritorio del usuario que ejecuta la instalacion. Otras entradas como `app.multisoft.test` y `admin.multisoft.test` permanecen intactas. `-WhatIf` muestra las acciones sin aplicarlas.

Si todavia no dispone del certificado, puede registrar solo el nombre ejecutando sin `-CertificatePath`; HTTPS mostrara advertencia hasta que se configure la confianza. No omitir las advertencias como procedimiento de instalacion.

Cerrar y abrir el navegador. Acceder a `https://informes.multisoft/login`. Para comprobar resolucion desde Windows usar:

```powershell
[System.Net.Dns]::GetHostAddresses('informes.multisoft')
Test-NetConnection informes.multisoft -Port 443
curl.exe -I https://informes.multisoft/login
```

`nslookup` consulta al DNS y no es la prueba adecuada para entradas del archivo hosts. No usar `curl -k`: ocultaria problemas de confianza.

## Revertir

El instalador muestra la ruta de su copia de seguridad. Restaurarla como administrador solo si no hubo modificaciones posteriores que necesite conservar; en ese caso editar exclusivamente la entrada `informes.multisoft`. Eliminar el acceso directo si corresponde. Si necesita retirar la confianza, identificar la CA por su huella en el almacen de certificados del equipo y comprobar que ninguna otra aplicacion dependa de ella antes de eliminarla.
