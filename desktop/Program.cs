using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Reflection;
using System.Text;
using System.Text.Json;

namespace SlicerDesktop;

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        bool smoke = args.Contains("--smoke-test");
        using var form = new SlicerWindow(smoke);
        Application.Run(form);
        return smoke ? form.TestExitCode : 0;
    }
}

internal sealed class SlicerWindow : Form
{
    private readonly WebView2 view = new() { Dock = DockStyle.Fill };
    private readonly bool smoke;
    private readonly string profile;
    private System.Windows.Forms.Timer? watchdog;
    internal int TestExitCode { get; private set; } = 1;

    internal SlicerWindow(bool smoke)
    {
        this.smoke = smoke;
        Text = "slicer-no-supports";
        MinimumSize = new Size(780, 600);
        Size = new Size(1400, 960);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(16, 20, 27);
        Icon = SystemIcons.Application;
        profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "slicer-no-supports", smoke ? "SmokeTest-" + Environment.ProcessId : "WebView2");
        Controls.Add(view);
        Shown += async (_, _) => await Initialize();
    }

    private async Task Initialize()
    {
        try
        {
            Directory.CreateDirectory(profile);
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: profile);
            await view.EnsureCoreWebView2Async(environment);
            var core = view.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultScriptDialogsEnabled = true;
            core.Settings.IsWebMessageEnabled = true;
            core.Settings.IsStatusBarEnabled = false;
            core.NewWindowRequested += (_, e) => { e.Handled = true; };
            core.NavigationStarting += (_, e) =>
            {
                if (!e.Uri.Equals("about:blank", StringComparison.OrdinalIgnoreCase))
                    e.Cancel = true;
            };
            // The UI is fully embedded; it needs no web connections.
            core.AddWebResourceRequestedFilter("http://*", CoreWebView2WebResourceContext.All);
            core.AddWebResourceRequestedFilter("https://*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += (_, e) =>
            {
                e.Response = environment.CreateWebResourceResponse(new MemoryStream(), 403, "Offline", "");
            };
            core.WebMessageReceived += OnSave;
            core.NavigationCompleted += async (_, e) =>
            {
                if (!e.IsSuccess)
                {
                    Fail("The embedded slicer page failed to load: " + e.WebErrorStatus);
                    return;
                }
                if (smoke) await CheckUi();
            };
            if (smoke)
            {
                watchdog = new System.Windows.Forms.Timer { Interval = 45000 };
                watchdog.Tick += (_, _) => Fail("Smoke test timed out.");
                watchdog.Start();
            }
            using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("SlicerDesktop.App.html")
                ?? throw new InvalidOperationException("The slicer HTML is missing.");
            using var reader = new StreamReader(stream, Encoding.UTF8);
            core.NavigateToString(await reader.ReadToEndAsync());
        }
        catch (Exception ex)
        {
            Fail("The slicer could not start. Ensure the Microsoft Edge WebView2 Runtime is installed.\n\n" + ex.Message);
        }
    }

    private void Fail(string message)
    {
        watchdog?.Stop();
        if (smoke)
        {
            Console.Error.WriteLine(message);
            TestExitCode = 1;
            Close();
        }
        else
        {
            MessageBox.Show(this, message, "slicer-no-supports", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    private async Task CheckUi()
    {
        try
        {
            var json = await view.CoreWebView2.ExecuteScriptAsync("""
              (() => {
                const expected = ['file','canvas','bedX','bedY','bedZ','printSpeed','travelSpeed','nozzleTemp','bedTemp','infill','gcode','export'];
                if (!expected.every(id => document.getElementById(id))) return false;
                if (document.getElementById('supported').textContent !== '288.0 mm²') return false;
                const m = SlicerLab.box(0,0,0,10,10,1);
                const r = SlicerLab.gcode(m,{bedX:220,bedY:220,nozzleTemp:205,infill:20});
                if (!r.text.includes('M109 S205') || r.stats.layers !== 5) return false;
                try { SlicerLab.gcode(SlicerLab.demo(), {bedX:25}); return false; }
                catch (e) { if (!e.message.includes('does not fit')) return false; }
                return true;
              })()
              """);
            if (json != "true")
            {
                Fail("Embedded UI test failed: " + json);
                return;
            }
            Console.WriteLine("WebView2 desktop smoke test: embedded UI, slicing and bed limits passed.");
            watchdog?.Stop();
            TestExitCode = 0;
            Close();
        }
        catch (Exception ex) { Fail(ex.Message); }
    }

    private void OnSave(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (smoke || e.Source != "about:blank") return;
        try
        {
            using var message = JsonDocument.Parse(e.WebMessageAsJson);
            var data = message.RootElement;
            if (data.GetProperty("type").GetString() != "saveFile") return;
            string name = Path.GetFileName(data.GetProperty("filename").GetString() ?? "");
            string text = data.GetProperty("text").GetString() ?? "";
            string ext = Path.GetExtension(name).ToLowerInvariant();
            if ((ext != ".gcode" && ext != ".json") || text.Length > 64 * 1024 * 1024)
                throw new InvalidOperationException("Invalid export.");
            // Queue the dialog outside the WebView event handler.
            BeginInvoke((Action)(() =>
            {
                using var dialog = new SaveFileDialog
                {
                    FileName = name,
                    Filter = ext == ".gcode" ? "G-code (*.gcode)|*.gcode" : "Toolpath preview (*.json)|*.json",
                    DefaultExt = ext.TrimStart('.'),
                    AddExtension = true,
                    OverwritePrompt = true,
                    InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments)
                };
                if (dialog.ShowDialog(this) != DialogResult.OK) return;
                try { File.WriteAllText(dialog.FileName, text, new UTF8Encoding(false)); }
                catch (Exception ex) { MessageBox.Show(this, ex.Message, "Could not save", MessageBoxButtons.OK, MessageBoxIcon.Error); }
            }));
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, ex.Message, "Export error", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
