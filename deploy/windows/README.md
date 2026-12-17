# Acceso local desde Windows

## Instalador grafico: un archivo EXE por cliente

El administrador prepara una vez el paquete en Windows. Desde esta carpeta:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Build-MultisoftInstaller.ps1 -ServerIP 192.168.1.74 -CertificatePath .\multisoft-root.crt
```

Se genera `output/installers/Instalar-acceso-Multisoft.exe` en la raiz del proyecto. El EXE incluye los scripts, la IP, el nombre y solamente la CA publica de esta instalacion. Distribuir ese unico archivo a las PCs del mismo cliente; no necesitan certificados ni scripts separados. No usar el paquete de un cliente en otro con una CA diferente. El EXE no se guarda en Git porque es especifico de una instalacion; el codigo fuente y el generador si se versionan.

En cada equipo: doble clic, aceptar el permiso de administrador y pulsar **Instalar**. Al terminar pulsar **Abrir informes**. El acceso directo se crea en el escritorio publico para todos los usuarios, incluso cuando un usuario ingresa credenciales de otro administrador en UAC. Puede corregirse la IP antes de instalar. Se conserva la copia de seguridad de hosts; los archivos temporales del paquete se retiran al terminar.

El instalador usa Windows Forms y .NET Framework 4.5 o superior, y ejecuta PowerShell 5.1 internamente sin ventana de consola. El usuario no escribe comandos. Las politicas corporativas que bloqueen scripts o ejecutables deben gestionarse por el administrador. El paquete generado no tiene firma Authenticode; Windows puede mostrar editor desconocido. Para distribucion empresarial con identidad de editor, firmar el EXE con el certificado de firma de codigo de la organizacion. El certificado HTTPS del servidor no es un certificado de firma de codigo.

La construccion valida que la CA sea publica, vigente y tenga una unica extension Basic Constraints CA:TRUE. La ventana muestra el nombre y la huella de la CA. La configuracion del servidor Linux sigue siendo un requisito; el EXE no modifica Nginx ni emite certificados.

## Alternativa por PowerShell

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
