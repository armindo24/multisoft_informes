"""Genera certificados y configuracion por cliente. Ejecutar en Linux con Python 3 y OpenSSL."""
import argparse
import ipaddress
import pathlib
import re
import subprocess


def write_configuration(repo, output, host, server_ip, certificate, private_key):
    template = (repo / 'deploy/nginx/centos9/multisoft.conf').read_text(encoding='utf-8')
    template = template.replace('listen 80;', 'listen 443 ssl;\n    ssl_certificate /etc/pki/multisoft/server.crt;\n    ssl_certificate_key /etc/pki/multisoft/server.key;\n    ssl_protocols TLSv1.2 TLSv1.3;')
    template = template.replace('/etc/pki/multisoft/server.crt', certificate).replace('/etc/pki/multisoft/server.key', private_key)
    template = template.replace('server_name _;', 'server_name ' + host + ';')
    redirect = 'server {\n    listen 80;\n    server_name ' + host + ';\n    return 308 https://' + host + '$request_uri;\n}\n\n'
    (output / 'multisoft.conf').write_text(redirect + template, encoding='utf-8')
    (output / 'https.conf').write_text('[Service]\nEnvironment="NODE_API_URL=http://127.0.0.1:3000/api/v1"\nEnvironment="APP_BASE_URL=https://' + host + '"\nEnvironment="NEXT_PUBLIC_APP_URL=https://' + host + '"\nEnvironment="REPORT_SCHEDULE_BASE_URL=https://' + host + '"\nEnvironment="AUTH_COOKIE_SECURE=true"\n', encoding='utf-8')
    (output / 'dns-interno.txt').write_text(host + ' A ' + server_ip + '\n', encoding='ascii')
    (output / 'hosts.txt').write_text(server_ip + ' ' + host + '\n', encoding='ascii')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--hostname', default='informes.multisoft')
    parser.add_argument('--server-ip', required=True)
    parser.add_argument('--output', required=True, help='Directorio privado fuera del repositorio')
    parser.add_argument('--renew', action='store_true', help='Renovar certificado conservando la CA')
    parser.add_argument('--public-certificate', action='store_true', help='Usar certificado publico emitido con Certbot; no genera CA privada')
    args = parser.parse_args()
    if args.public_certificate and args.renew:
        parser.error('Renovar certificados publicos con Certbot, no con --renew')
    host = args.hostname.lower()
    if len(host) > 253 or not re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+', host):
        parser.error('Nombre DNS invalido')
    ipaddress.ip_address(args.server_ip)
    output = pathlib.Path(args.output).resolve()
    repo = pathlib.Path(__file__).resolve().parent.parent
    if output == repo or repo in output.parents:
        parser.error('Los certificados privados deben guardarse fuera del repositorio')
    output.mkdir(parents=True, exist_ok=True, mode=0o700)
    output.chmod(0o700)

    if args.public_certificate:
        certificate_dir = '/etc/letsencrypt/live/' + host
        write_configuration(repo, output, host, args.server_ip, certificate_dir + '/fullchain.pem', certificate_dir + '/privkey.pem')
        print('Configuracion preparada. Emitir el certificado publico antes de instalar Nginx.\nURL: https://' + host + '/login')
        return

    def run(*params):
        subprocess.run(['openssl', *params], cwd=output, check=True)

    ca_key, ca_cert = output / 'root.key', output / 'multisoft-root.crt'
    if ca_key.exists() != ca_cert.exists():
        parser.error('CA incompleta: restaure la copia de seguridad antes de continuar')
    if not ca_key.exists():
        # No heredar extensiones de /etc/pki/tls/openssl.cnf del cliente.
        (output / 'root.cnf').write_text(
            '[req]\ndistinguished_name=dn\nx509_extensions=ca\nprompt=no\n'
            '[dn]\nO=Multisoft\nCN=Multisoft CA ' + host + '\n'
            '[ca]\nbasicConstraints=critical,CA:TRUE,pathlen:0\n'
            'keyUsage=critical,keyCertSign,cRLSign\nsubjectKeyIdentifier=hash\n',
            encoding='ascii')
        run('req', '-x509', '-newkey', 'rsa:3072', '-nodes', '-sha256', '-days', '3650',
            '-keyout', 'root.key', '-out', 'multisoft-root.crt',
            '-config', 'root.cnf')
    ca_key.chmod(0o600)
    cert, key = output / 'server.crt', output / 'server.key'
    if args.renew or not cert.exists():
        run('x509', '-checkend', str(398 * 86400), '-noout', '-in', 'multisoft-root.crt')
        extensions = output / 'server.ext'
        extensions.write_text('basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectKeyIdentifier=hash\nauthorityKeyIdentifier=keyid,issuer\nsubjectAltName=DNS:' + host + '\n', encoding='ascii')
        (output / 'request.cnf').write_text('[req]\ndistinguished_name=dn\nprompt=no\n[dn]\nCN=' + host + '\n', encoding='ascii')
        run('req', '-new', '-newkey', 'rsa:2048', '-nodes', '-sha256',
            '-keyout', 'server.key', '-out', 'server.csr', '-config', 'request.cnf')
        key.chmod(0o600)
        run('x509', '-req', '-in', 'server.csr', '-CA', 'multisoft-root.crt',
            '-CAkey', 'root.key', '-CAcreateserial', '-days', '397', '-sha256',
            '-extfile', 'server.ext', '-out', 'server.crt')
    run('verify', '-CAfile', 'multisoft-root.crt', '-verify_hostname', host, 'server.crt')
    if not key.exists():
        parser.error('Falta server.key; restaure la clave o use --renew')

    write_configuration(repo, output, host, args.server_ip, '/etc/pki/multisoft/server.crt', '/etc/pki/multisoft/server.key')
    print('Preparado en ' + str(output) + '\nURL: https://' + host + '/login\nDistribuya solamente multisoft-root.crt. Nunca distribuya las claves .key.')


if __name__ == '__main__':
    main()
