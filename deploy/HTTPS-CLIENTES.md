# Acceso interno: https://informes.multisoft

Para un dominio registrado y sin instalar confianza en los equipos, usar [HTTPS-DOMINIO-PUBLICO.md](HTTPS-DOMINIO-PUBLICO.md). Esta guia corresponde solamente a la alternativa con CA privada.

Cada red de cliente resuelve el mismo nombre a su propio servidor. No es un dominio publico ni permite acceso desde Internet por si solo. Se utiliza una CA privada independiente por instalacion; los equipos deben confiar en su certificado raiz.

## Preparar en el servidor Linux

Requiere Python 3, OpenSSL y Nginx. Desde el repositorio:

```bash
sudo python3 deploy/configure_https.py --server-ip 192.168.1.74 --output /root/multisoft-certificados
```

El parametro IP se cambia en cada cliente. El nombre predeterminado es `informes.multisoft`; se puede personalizar con `--hostname`. El script conserva la CA y no reemplaza certificados existentes. Las claves quedan fuera de Git y con permisos privados. Conservar una copia de seguridad privada de este directorio.

## Instalar certificados y configuracion

Primero guardar copia de la configuracion Nginx existente. Sustituir el archivo que actualmente sirve Multisoft; no mantener otro bloque con el mismo nombre/puerto. Estos comandos asumen `/etc/nginx/conf.d/multisoft.conf`:

```bash
sudo cp -a /etc/nginx/conf.d/multisoft.conf /root/multisoft-nginx-anterior.conf
sudo install -d -m 700 /etc/pki/multisoft
sudo install -m 600 /root/multisoft-certificados/server.key /etc/pki/multisoft/server.key
sudo install -m 644 /root/multisoft-certificados/server.crt /etc/pki/multisoft/server.crt
sudo install -m 644 /root/multisoft-certificados/multisoft.conf /etc/nginx/conf.d/multisoft.conf
sudo restorecon -Rv /etc/pki/multisoft /etc/nginx/conf.d
sudo nginx -t
```

Continuar solamente si `nginx -t` pasa. Ante un fallo restaurar la copia antes de recargar. El archivo mantiene las rutas de API, assets y medios de la instalacion CentOS 9 y redirige HTTP 80 a HTTPS 443.

```bash
sudo install -d /etc/systemd/system/multisoft-next.service.d
sudo install -m 644 /root/multisoft-certificados/https.conf /etc/systemd/system/multisoft-next.service.d/https.conf
sudo systemctl daemon-reload
sudo systemctl restart multisoft-next
sudo systemctl reload nginx
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

Los comandos firewall aplican cuando se usa firewalld. Mantener los puertos 3000 y 3001 restringidos a la maquina/red administrativa: el acceso de usuarios sera por Nginx. El servicio Next conserva su configuracion existente y usa HTTPS para enlaces de reportes y cookies. La API interna continua por loopback, sin depender de Nginx. Si hay un `REPORT_SCHEDULE_BASE_URL` distinto en la instalacion, revisar que el override sea el deseado.

## Resolver el nombre y confiar en la CA

En el DNS del cliente agregar un registro A `informes.multisoft` hacia la IP del servidor. Configurar ese DNS en los equipos de la red. Como alternativa en pocos equipos, agregar la linea de `hosts.txt` a `C:\Windows\System32\drivers\etc\hosts` como administrador.

Copiar **solo** `multisoft-root.crt` a los equipos. Importarlo en Windows como administrador:

```powershell
certutil -addstore -f Root .\multisoft-root.crt
ipconfig /flushdns
```

En un dominio Windows se puede distribuir la raiz mediante GPO a Entidades de certificacion raiz de confianza. En otros sistemas/navegadores, instalarla en su almacen de confianza correspondiente. Reiniciar el navegador y abrir `https://informes.multisoft/login`. No distribuir `root.key` ni `server.key`.

## Renovacion y comprobaciones

### Actualizar instalaciones existentes: logo y puerto privado

`npm run start` ahora escucha solamente en `127.0.0.1:3001`. No se puede abrir desde otras maquinas por IP:3001; Nginx sigue accediendo por loopback. No requiere reconstruir Next para este cambio del comando de inicio. Si el servicio usa un comando distinto de `npm run start`, agregar igualmente `--hostname 127.0.0.1` al comando real de Next.

La plantilla Nginx busca logos en `/opt/multisoft/assets` y usa Next como respaldo para archivos anteriores de `frontend-next/public/assets`. Actualizar Git no modifica automaticamente el archivo activo de Nginx: volver a ejecutar el generador, respaldar la configuracion activa e instalar la nueva, verificar con `nginx -t` y recargar. No es necesario renovar ni volver a instalar la raiz en Windows por este cambio.

Validar en Linux `ss -ltnp | grep ':3001'`: debe escuchar en `127.0.0.1`, no en `0.0.0.0` ni `[::]`. Desde Windows, `Test-NetConnection 192.168.1.74 -Port 3001` debe fallar y HTTPS debe seguir funcionando.

El certificado de servidor vence a los 397 dias. Programar su renovacion antes de un ano y conservar la misma CA para no reinstalar confianza:

```bash
sudo python3 deploy/configure_https.py --server-ip 192.168.1.74 --output /root/multisoft-certificados --renew
sudo install -m 600 /root/multisoft-certificados/server.key /etc/pki/multisoft/server.key
sudo install -m 644 /root/multisoft-certificados/server.crt /etc/pki/multisoft/server.crt
sudo restorecon -Rv /etc/pki/multisoft
sudo nginx -t && sudo systemctl reload nginx
```

Validar desde un equipo cliente: nombre resuelto a la IP correcta, HTTP redirige a HTTPS, certificado confiable, login/logout, consulta de informes y exportacion. Desde Linux comprobar sin desactivar validacion TLS:

```bash
curl --cacert /root/multisoft-certificados/multisoft-root.crt --resolve informes.multisoft:443:127.0.0.1 -I https://informes.multisoft/login
curl -I -H 'Host: informes.multisoft' http://127.0.0.1/login
```

Para revertir restaurar la copia de Nginx y retirar solo el override `https.conf`, ejecutar daemon-reload, reiniciar Next y validar Nginx antes de recargar. La activacion debe hacerse en el servidor: generar estos archivos en el repositorio no modifica el DNS ni la instalacion Linux.
