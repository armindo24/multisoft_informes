using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Reflection;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;

[assembly: AssemblyTitle("Instalar acceso Multisoft")]
[assembly: AssemblyCompany("Multisoft")]
[assembly: AssemblyProduct("Multisoft Informes Gerenciales")]
[assembly: AssemblyVersion("1.0.0.0")]

namespace Multisoft.AccessInstaller
{
    public sealed class InstallerForm : Form
    {
        readonly string host;
        readonly TextBox address;
        readonly TextBox details;
        readonly Label status;
        readonly Button install;
        readonly Button open;
        readonly Button close;
        bool busy;

        public InstallerForm()
        {
            string[] config = ReadText("client.config").Trim().Split('\n');
            host = config[0].Trim();
            Text = "Multisoft · Configurar acceso";
            Font = new Font("Segoe UI", 10);
            BackColor = Color.White;
            ClientSize = new Size(570, 470);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            AutoScaleMode = AutoScaleMode.Dpi;

            Label brand = LabelAt("MULTISOFT", 28, 22, 510, 24);
            brand.ForeColor = Color.FromArgb(0, 121, 151);
            brand.Font = new Font("Segoe UI", 12, FontStyle.Bold);
            Label heading = LabelAt("Acceso a Informes Gerenciales", 28, 59, 510, 32);
            heading.Font = new Font("Segoe UI", 17, FontStyle.Bold);
            LabelAt("Configura esta PC para ingresar al servidor de tu empresa.", 28, 102, 510, 24);
            Label url = LabelAt("https://" + host + "/login", 28, 133, 510, 24);
            url.ForeColor = Color.FromArgb(0, 121, 151);
            LabelAt("IP del servidor", 28, 177, 510, 23);
            address = new TextBox { Left = 28, Top = 203, Width = 514, Text = config[1].Trim(), AccessibleName = "IP del servidor" };
            Controls.Add(address);
            LabelAt("Se instalará el certificado de confianza y un acceso directo para todos los usuarios.", 28, 244, 514, 44);

            using (X509Certificate2 certificate = new X509Certificate2(ReadBytes("root.crt")))
            {
                details = new TextBox { Left = 28, Top = 296, Width = 514, Height = 61, ReadOnly = true, Multiline = true, BorderStyle = BorderStyle.None, BackColor = Color.FromArgb(245, 248, 251), Font = new Font("Segoe UI", 8), Text = "CA: " + certificate.Subject + "\r\nHuella: " + certificate.Thumbprint + "\r\nVigente hasta: " + certificate.NotAfter.ToString("dd/MM/yyyy") };
                Controls.Add(details);
            }
            status = LabelAt("Listo para instalar. No se modifica el servidor Linux.", 28, 365, 514, 36);
            status.Font = new Font("Segoe UI", 9);
            install = new Button { Left = 28, Top = 412, Width = 155, Height = 35, Text = "Instalar", BackColor = Color.FromArgb(0, 121, 151), ForeColor = Color.White, FlatStyle = FlatStyle.Flat };
            open = new Button { Left = 195, Top = 412, Width = 175, Height = 35, Text = "Abrir informes", Enabled = false };
            close = new Button { Left = 382, Top = 412, Width = 160, Height = 35, Text = "Cerrar", DialogResult = DialogResult.Cancel };
            Controls.AddRange(new Control[] { install, open, close });
            install.Click += async delegate { await Install(); };
            open.Click += delegate { Process.Start(new ProcessStartInfo("https://" + host + "/login") { UseShellExecute = true }); };
            close.Click += delegate { Close(); };
            AcceptButton = install;
            CancelButton = close;
            FormClosing += delegate(object sender, FormClosingEventArgs e) { if (busy) e.Cancel = true; };
        }

        Label LabelAt(string text, int x, int y, int width, int height)
        {
            Label label = new Label { Text = text, Left = x, Top = y, Width = width, Height = height };
            Controls.Add(label);
            return label;
        }

        async Task Install()
        {
            IPAddress ip;
            if (!IPAddress.TryParse(address.Text.Trim(), out ip))
            {
                MessageBox.Show(this, "Escribe una IP válida del servidor.", "Multisoft", MessageBoxButtons.OK, MessageBoxIcon.Information);
                address.Focus();
                return;
            }
            busy = true;
            install.Enabled = open.Enabled = close.Enabled = address.Enabled = false;
            status.Text = "Configurando el nombre, certificado y acceso directo…";
            try
            {
                string result = await Task.Run(() => RunInstallation(ip.ToString(), host));
                status.Text = "Configuración completada. Ya puedes abrir los informes.";
                status.ForeColor = Color.FromArgb(0, 110, 85);
                details.Text = result;
                details.ScrollBars = ScrollBars.Vertical;
                open.Enabled = true;
                install.Text = "Instalado";
            }
            catch (Exception error)
            {
                status.Text = "No se pudo completar la instalación.";
                status.ForeColor = Color.Firebrick;
                details.Text = error.Message;
                details.ScrollBars = ScrollBars.Vertical;
                MessageBox.Show(this, error.Message, "Multisoft · No se pudo instalar", MessageBoxButtons.OK, MessageBoxIcon.Error);
                install.Enabled = true;
            }
            finally { busy = false; close.Enabled = true; address.Enabled = install.Enabled; }
        }

        static string Quote(string text) { return "'" + text.Replace("'", "''") + "'"; }

        static string RunInstallation(string ip, string host)
        {
            string directory = Path.Combine(Path.GetTempPath(), "MultisoftAccess-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(directory);
            string[] names = { "Install-MultisoftAccess.ps1", "MultisoftHosts.ps1", "root.crt" };
            try
            {
                foreach (string name in names) File.WriteAllBytes(Path.Combine(directory, name), ReadBytes(name));
                string command = "$ErrorActionPreference='Stop'; try { & " + Quote(Path.Combine(directory, names[0])) + " -ServerIP " + Quote(ip) + " -HostName " + Quote(host) + " -CertificatePath " + Quote(Path.Combine(directory, "root.crt")) + " -CreateShortcut -AllUsersShortcut; exit 0 } catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }";
                string encoded = Convert.ToBase64String(Encoding.Unicode.GetBytes(command));
                string powershell = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "WindowsPowerShell", "v1.0", "powershell.exe");
                ProcessStartInfo info = new ProcessStartInfo(powershell, "-NoProfile -NonInteractive -ExecutionPolicy Bypass -EncodedCommand " + encoded) {
                    UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true
                };
                using (Process process = Process.Start(info))
                {
                    Task<string> output = process.StandardOutput.ReadToEndAsync();
                    Task<string> errors = process.StandardError.ReadToEndAsync();
                    process.WaitForExit();
                    Task.WaitAll(output, errors);
                    if (process.ExitCode != 0) throw new InvalidOperationException(errors.Result + "\r\n" + output.Result);
                    return output.Result;
                }
            }
            finally
            {
                foreach (string name in names) { try { File.Delete(Path.Combine(directory, name)); } catch { } }
                try { Directory.Delete(directory, false); } catch { }
            }
        }

        public static byte[] ReadBytes(string name)
        {
            using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
            {
                if (stream == null) throw new InvalidOperationException("El instalador está incompleto: " + name);
                using (MemoryStream bytes = new MemoryStream()) { stream.CopyTo(bytes); return bytes.ToArray(); }
            }
        }
        public static string ReadText(string name) { return Encoding.UTF8.GetString(ReadBytes(name)).TrimStart('\uFEFF'); }
    }

    static class Program
    {
        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try { Application.Run(new InstallerForm()); }
            catch (Exception error) { MessageBox.Show(error.Message, "Multisoft", MessageBoxButtons.OK, MessageBoxIcon.Error); }
        }
    }
}
