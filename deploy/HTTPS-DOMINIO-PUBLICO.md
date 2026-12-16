# informes.multisoft.com.py: certificado publico, servidor privado

Esta modalidad reemplaza la CA privada. Los navegadores no requieren importar certificados. No se abre el servidor a Internet ni se publican los puertos 3000/3001. Requiere controlar el DNS publico del dominio y el DNS interno de la red del cliente.

## 1. Emitir el certificado en Linux

Comprobar `certbot --version`. Si falta, instalar Certbot con el metodo soportado por la distribucion; no usar el Python 3.6 del sistema para instalar versiones actuales mediante pip. En instalaciones CentOS/RHEL con repositorios compatibles y paquete disponible: `dnf install certbot`.

```bash
certbot certonly --manual --preferred-challenges dns --key-type rsa \
  --cert-name informes.multisoft.com.py -d informes.multisoft.com.py
```

Certbot solicita un TXT en `_acme-challenge.informes.multisoft.com.py`. En cPanel > Zone Editor > multisoft.com.py > Manage, crear ese TXT con el valor exacto mostrado. Confirmar que cPanel administra los nameservers autoritativos del dominio; de lo contrario el TXT debe crearse en el proveedor autoritativo real. No cambiar registros web ni de correo existentes. Esperar su propagacion y despues continuar en Certbot. El valor TXT cambia entre validaciones; no existe un valor fijo que podamos incluir en Git.

Esta emision manual NO configura renovacion automatica. Antes de dejar la instalacion en produccion hay que configurar un cliente ACME con acceso API al DNS o delegar `_acme-challenge` a una zona con automatizacion. Un timer de `certbot renew` por si solo no automatiza el desafio manual. Tras renovar exitosamente, ejecutar `nginx -t` y recargar Nginx. No compartir claves API por chat ni guardarlas en Git.

## 2. Resolver el nombre en la red del cliente

En el router o servidor DNS interno, crear el registro A:

```text
informes.multisoft.com.py -> 192.168.1.74
```

Los equipos deben recibir ese DNS mediante DHCP. No agregar entradas hosts en cada PC. Revisar en un equipo `nslookup informes.multisoft.com.py`: debe devolver la IP privada correcta. Los equipos con DNS externo o DNS seguro propio requieren usar la resolucion interna de la organizacion para ese nombre. No es necesario publicar un registro A con IP privada en cPanel para emitir por DNS-01: el TXT publico valida el certificado y el A interno permite el acceso.

El mismo nombre puede apuntar a servidores distintos en redes separadas, pero para administrar varios clientes conviene un nombre por cliente, por ejemplo `ferrere.informes.multisoft.com.py`, con su certificado y clave independientes.

## 3. Preparar y activar Nginx

Desde `/opt/multisoft/multisoft_informes`:

```bash
python3 deploy/configure_https.py --public-certificate \
  --hostname informes.multisoft.com.py --server-ip 192.168.1.74 \
  --output /root/multisoft-dominio-publico
```

El generador solo prepara archivos; no emite certificados ni modifica DNS o servicios. La configuracion usa directamente `/etc/letsencrypt/live/informes.multisoft.com.py/fullchain.pem` y `privkey.pem`, sin copiar certificados que queden desactualizados. No reutilizar la configuracion privada anterior.

Una vez que Certbot haya emitido el certificado:

```bash
test -s /etc/letsencrypt/live/informes.multisoft.com.py/fullchain.pem
test -s /etc/letsencrypt/live/informes.multisoft.com.py/privkey.pem
cp -a /etc/nginx/conf.d/multisoft.conf /root/multisoft-nginx-antes-dominio.conf
install -m 644 /root/multisoft-dominio-publico/multisoft.conf /etc/nginx/conf.d/multisoft.conf
nginx -t
```

Detenerse ante cualquier error. No dejar bloques adicionales que atiendan el mismo nombre y puerto. Una vez validado:

```bash
install -d /etc/systemd/system/multisoft-next.service.d
install -m 644 /root/multisoft-dominio-publico/https.conf /etc/systemd/system/multisoft-next.service.d/https.conf
systemctl daemon-reload
systemctl restart multisoft-next
systemctl reload nginx
```

Permitir 80/443 en el firewall de la red interna. Si se usa firewalld, agregar servicios http/https en la zona de la interfaz LAN y recargar. No hacer port forwarding en el router para este uso interno. Si SELinux impide leer certificados, revisar los contextos y logs del servidor; no desactivar SELinux.

## 4. Verificar

Desde Linux, aun sin haber configurado el DNS interno:

```bash
curl --resolve informes.multisoft.com.py:443:127.0.0.1 -I https://informes.multisoft.com.py/login
```

Desde un equipo de la red: comprobar DNS, abrir `https://informes.multisoft.com.py/login` sin advertencia, iniciar/cerrar sesion, consultar informes y exportar. Comprobar enlaces enviados por correo. No usar `curl -k` para validar la confianza.

Referencias: https://letsencrypt.org/docs/challenge-types/#dns-01-challenge ; https://docs.cpanel.net/cpanel/domains/zone-editor/ ; https://eff-certbot.readthedocs.io/en/stable/using.html#manual
