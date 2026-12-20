// MASSAI MIX - toleo la PC (Windows .exe) - PROGRAMU HALISI
// Edwin Brown Massai, Copyright (c) 2026. All rights reserved. Haters make us perfect
// Programu inabeba app yote ndani yake, inaiendesha kwenye seva ndogo ya ndani (127.0.0.1 tu)
// na kuionyesha kwenye DIRISHA LAKE LENYEWE (Microsoft WebView2 - iko ndani ya Windows 10/11),
// bila kivinjari (browser), bila address bar, bila tabs.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("MASSAI MIX - DJ PLAYER")]
[assembly: AssemblyDescription("MASSAI MIX - DJ PLAYER")]
[assembly: AssemblyCompany("Edwin Brown Massai")]
[assembly: AssemblyProduct("MASSAI MIX")]
[assembly: AssemblyCopyright("Edwin Brown Massai (c) 2026. All rights reserved. Haters make us perfect")]
[assembly: AssemblyVersion("3.0.0.0")]
[assembly: AssemblyFileVersion("3.0.0.0")]

static class Massai
{
    public const int PORT = 47096;
    public const string NAME = "MASSAI MIX";
    public const string TITLE = "MASSAI MIX - DJ PLAYER";
    public static readonly string URL = "http://127.0.0.1:" + PORT + "/index.html";
    public static readonly string ORIGIN = "http://127.0.0.1:" + PORT;
    static readonly Dictionary<string, byte[]> cache = new Dictionary<string, byte[]>();
    static readonly Dictionary<string, string> resNames = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
    public static string dataDir;
    public static SynchronizationContext ui;
    public static Form mainForm;
    static bool serveOnly;
    static Process browser;

    [DllImport("user32.dll")] static extern IntPtr FindWindow(string cls, string title);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool DeleteFile(string path);
    const string UNINST = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\MASSAI MIX";
    static string installDir, installedExe;

    [STAThread]
    static void Main(string[] args)
    {
        // the WebView2 libraries travel inside this .exe; give them to .NET when it asks
        AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
        {
            string n = new AssemblyName(e.Name).Name + ".dll";
            using (Stream rs = Assembly.GetExecutingAssembly().GetManifestResourceStream("bin/" + n))
            {
                if (rs == null) return null;
                using (MemoryStream ms = new MemoryStream()) { rs.CopyTo(ms); return Assembly.Load(ms.ToArray()); }
            }
        };
        Run(args);
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Run(string[] args)
    {
        serveOnly = args.Length > 0 && args[0] == "--serve";
        bool first;
        Mutex mtx = new Mutex(true, "MASSAI_MIX_PC_SINGLE", out first);
        string la = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        dataDir = Path.Combine(la, NAME);
        installDir = Path.Combine(la, "Programs", NAME); installedExe = Path.Combine(installDir, NAME + ".exe");
        try { Directory.CreateDirectory(dataDir); } catch { }
        if (!serveOnly) Application.EnableVisualStyles();
        if (args.Length > 0 && args[0] == "--uninstall") { Uninstall(first, args.Length > 1 && args[1] == "--quiet"); return; }
        // started from a download (ZIP, Downloads, Desktop...): install or update the copy in AppData\Local\Programs, then run that one
        if (!serveOnly && !SamePath(Application.ExecutablePath, installedExe))
        {
            if (!first) { Msg("MASSAI MIX iko wazi sasa hivi.\nIfunge kwanza kwa kitufe cha ⏻, kisha fungua faili hili tena ili kuisakinisha / kuisasisha."); return; }
            bool had = File.Exists(installedExe);
            try
            {
                Directory.CreateDirectory(installDir);
                File.Copy(Application.ExecutablePath, installedExe, true);
                DeleteFile(installedExe + ":Zone.Identifier");
                Register(); Shortcuts(true);
                mtx.ReleaseMutex(); mtx.Dispose();
                Process.Start(new ProcessStartInfo(installedExe) { UseShellExecute = true, WorkingDirectory = installDir });
                return;
            }
            catch (Exception ex) { Msg((had ? "Imeshindwa kusasisha MASSAI MIX iliyosakinishwa" : "Imeshindwa kusakinisha MASSAI MIX") + " (" + ex.Message + ").\nItafunguka kutoka hapa ilipo."); }
        }
        if (!first && !serveOnly)
        {   // already open: bring its window to the front
            IntPtr h = FindWindow(null, TITLE);
            if (h != IntPtr.Zero) { ShowWindow(h, 9); SetForegroundWindow(h); }
            return;
        }

        foreach (string n in Assembly.GetExecutingAssembly().GetManifestResourceNames())
        {
            string k = n.Replace('\\', '/');
            if (k.StartsWith("app/")) resNames[k.Substring(4)] = n;
        }

        TcpListener listener;
        try { listener = new TcpListener(IPAddress.Loopback, PORT); listener.Start(); }
        catch (Exception ex)
        {
            Msg("Mlango (port) " + PORT + " unatumiwa na programu nyingine.\nFunga programu hiyo kisha jaribu tena.\n\n" + ex.Message);
            return;
        }
        Thread t = new Thread(() => AcceptLoop(listener)); t.IsBackground = true; t.Start();
        if (serveOnly) { Console.WriteLine("MASSAI MIX serving " + URL); Thread.Sleep(Timeout.Infinite); return; }

        Application.SetCompatibleTextRenderingDefault(false);
        ui = new WindowsFormsSynchronizationContext();
        SynchronizationContext.SetSynchronizationContext(ui);
        if (SamePath(Application.ExecutablePath, installedExe)) { Register(); Shortcuts(false); } else FirstRun();

        // the native loader must be on disk BEFORE asking Windows about WebView2
        try { CoreWebView2Environment.SetLoaderDllFolderPath(LoaderDir()); } catch { }
        string ver = "unknown";
        try { ver = CoreWebView2Environment.GetAvailableBrowserVersionString(); }
        catch (WebView2RuntimeNotFoundException) { ver = null; }
        catch { ver = "unknown"; }   // any other hiccup: still try the real window
        if (string.IsNullOrEmpty(ver))
        {   // very old Windows without WebView2: fall back to an app-mode browser window
            Msg("Kompyuta hii haina Microsoft WebView2 Runtime, kwa hiyo MASSAI MIX itafunguka kwenye dirisha la kivinjari.\n\n" +
                "Ili ipate dirisha lake halisi, sakinisha \"WebView2 Runtime\" kutoka tovuti ya Microsoft, kisha fungua MASSAI MIX tena.");
            Fallback();
            GC.KeepAlive(mtx);
            return;
        }
        mainForm = new MainForm();
        Application.Run(mainForm);
        GC.KeepAlive(mtx);
    }

    public static void Msg(string m) { if (!serveOnly) MessageBox.Show(m, NAME, MessageBoxButtons.OK, MessageBoxIcon.Information); else Console.WriteLine(m); }

    public static void Quit()
    {
        try { if (mainForm != null && !mainForm.IsDisposed) { mainForm.Close(); return; } } catch { }
        try { if (browser != null && !browser.HasExited) { browser.CloseMainWindow(); if (!browser.WaitForExit(2500)) browser.Kill(); } } catch { }
        Application.Exit();
        Environment.Exit(0);
    }

    public static void OpenExternal(string url) { try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { } }

    // ---- fallback for computers without WebView2 (the old way: a browser window in app mode)
    static bool LaunchBrowser()
    {
        string pf86 = Environment.GetEnvironmentVariable("ProgramFiles(x86)") ?? "", pf = Environment.GetEnvironmentVariable("ProgramFiles") ?? "";
        string la = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string[] c = { Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"), Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe"),
                       Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"), Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"), Path.Combine(la, @"Google\Chrome\Application\chrome.exe") };
        string b = null; foreach (string p in c) if (File.Exists(p)) { b = p; break; }
        if (b == null) { OpenExternal(URL); return false; }
        string a = "--app=" + URL + " --user-data-dir=\"" + Path.Combine(dataDir, "Browser") + "\" --no-first-run --no-default-browser-check --autoplay-policy=no-user-gesture-required --start-maximized";
        try { browser = Process.Start(new ProcessStartInfo(b, a) { UseShellExecute = false }); } catch { OpenExternal(URL); return false; }
        System.Windows.Forms.Timer w = new System.Windows.Forms.Timer { Interval = 2000 };
        w.Tick += (s, e) => { try { if (browser.HasExited) { Application.Exit(); Environment.Exit(0); } } catch { } };
        w.Start(); return true;
    }
    static void Fallback() { if (LaunchBrowser()) Application.Run(); else Thread.Sleep(Timeout.Infinite); }
    public static void StartFallback() { if (!LaunchBrowser()) { /* keep the server alive while the default browser shows the app */ } }

    static bool SamePath(string a, string b) { try { return string.Equals(Path.GetFullPath(a).TrimEnd('\\'), Path.GetFullPath(b).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase); } catch { return false; } }

    static string AppVersion()
    {
        try
        {
            using (Stream rs = Assembly.GetExecutingAssembly().GetManifestResourceStream(resNames.ContainsKey("js/core.js") ? resNames["js/core.js"] : "app/js/core.js"))
            using (StreamReader r = new StreamReader(rs)) { string t = r.ReadToEnd(); int i = t.IndexOf("APP_VER = \""); if (i >= 0) { i += 11; return t.Substring(i, t.IndexOf('"', i) - i); } }
        }
        catch { }
        return "3.0";
    }

    // Apps & Features / Control Panel entry with an Uninstall button (no administrator needed)
    static void Register()
    {
        try
        {
            using (RegistryKey k = Registry.CurrentUser.CreateSubKey(UNINST))
            {
                k.SetValue("DisplayName", TITLE);
                k.SetValue("DisplayIcon", installedExe + ",0");
                k.SetValue("DisplayVersion", AppVersion());
                k.SetValue("Publisher", "Edwin Brown Massai");
                k.SetValue("InstallLocation", installDir);
                k.SetValue("UninstallString", "\"" + installedExe + "\" --uninstall");
                k.SetValue("QuietUninstallString", "\"" + installedExe + "\" --uninstall --quiet");
                k.SetValue("URLInfoAbout", "https://edwinmasai-collab.github.io/massai-mix/");
                k.SetValue("HelpLink", "https://wa.me/255762083408");
                k.SetValue("Contact", "WhatsApp +255 762 083 408 | Call/SMS +255 711 509 830 | +255 502 256");
                k.SetValue("Comments", "MASSAI MIX - DJ PLAYER. Haters make us perfect");
                k.SetValue("NoModify", 1, RegistryValueKind.DWord);
                k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                try { k.SetValue("EstimatedSize", (int)(new FileInfo(installedExe).Length / 1024), RegistryValueKind.DWord); } catch { }
                if (k.GetValue("InstallDate") == null) k.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd"));
            }
        }
        catch { }
    }

    static string DesktopLnk() { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), NAME + ".lnk"); }
    static string StartDir() { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), NAME); }
    static void Shortcuts(bool force)
    {
        try
        {
            string flag = Path.Combine(dataDir, "installed.txt");
            if (!force && File.Exists(flag) && File.ReadAllText(flag).Trim() == installedExe && File.Exists(DesktopLnk())) return;
            MakeShortcut(DesktopLnk(), installedExe);
            Directory.CreateDirectory(StartDir());
            MakeShortcut(Path.Combine(StartDir(), NAME + ".lnk"), installedExe);
            File.WriteAllText(flag, installedExe);
        }
        catch { }
    }

    static void Uninstall(bool first, bool quiet)
    {
        if (!first) { Msg("Funga MASSAI MIX kwanza (kitufe cha ⏻), kisha jaribu kuiondoa tena."); return; }
        bool wipe = false;
        if (!quiet)
        {
            if (MessageBox.Show("Ondoa MASSAI MIX kwenye kompyuta hii?", NAME, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            DialogResult d = MessageBox.Show("Futa pia nyimbo, video, sauti na mipangilio yako?\n\nYES - futa kila kitu\nNO - acha nyimbo zibaki (ukisakinisha tena zitarudi)", NAME, MessageBoxButtons.YesNoCancel, MessageBoxIcon.Warning);
            if (d == DialogResult.Cancel) return; wipe = d == DialogResult.Yes;
        }
        try { File.Delete(DesktopLnk()); } catch { }
        try { Directory.Delete(StartDir(), true); } catch { }
        try { Registry.CurrentUser.DeleteSubKeyTree(UNINST, false); } catch { }
        try { File.Delete(Path.Combine(dataDir, "installed.txt")); } catch { }
        string cmd = "/c ping 127.0.0.1 -n 3 > nul & rmdir /s /q \"" + installDir + "\"" + (wipe ? " & rmdir /s /q \"" + dataDir + "\"" : "");
        try { Process.Start(new ProcessStartInfo("cmd.exe", cmd) { CreateNoWindow = true, UseShellExecute = false, WindowStyle = ProcessWindowStyle.Hidden }); } catch { }
        if (!quiet) MessageBox.Show("MASSAI MIX imeondolewa." + (wipe ? "" : "\nNyimbo na mipangilio yako bado imehifadhiwa."), NAME, MessageBoxButtons.OK, MessageBoxIcon.Information);
    }

    // first run: desktop + start menu shortcuts
    static void FirstRun()
    {
        string flag = Path.Combine(dataDir, "installed.txt"), exe = Application.ExecutablePath;
        try
        {
            if (File.Exists(flag) && File.ReadAllText(flag).Trim() == exe) return;
            MakeShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), NAME + ".lnk"), exe);
            string sm = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), NAME);
            Directory.CreateDirectory(sm);
            MakeShortcut(Path.Combine(sm, NAME + ".lnk"), exe);
            File.WriteAllText(flag, exe);
        }
        catch { }
    }

    static void MakeShortcut(string lnk, string target)
    {
        Type t = Type.GetTypeFromProgID("WScript.Shell"); if (t == null) return;
        object sh = Activator.CreateInstance(t);
        object s = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, sh, new object[] { lnk });
        Type st = s.GetType();
        st.InvokeMember("TargetPath", BindingFlags.SetProperty, null, s, new object[] { target });
        st.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, s, new object[] { Path.GetDirectoryName(target) });
        st.InvokeMember("IconLocation", BindingFlags.SetProperty, null, s, new object[] { target + ",0" });
        st.InvokeMember("Description", BindingFlags.SetProperty, null, s, new object[] { "MASSAI MIX - DJ PLAYER - Edwin Brown Massai" });
        st.InvokeMember("Save", BindingFlags.InvokeMethod, null, s, null);
    }

    // songs and settings saved by the old browser-window version move into the new window once
    public static void Migrate(string udf)
    {
        try
        {
            string oldDef = Path.Combine(dataDir, "Browser", "Default"), newDef = Path.Combine(udf, "EBWebView", "Default");
            if (!Directory.Exists(oldDef) || Directory.Exists(Path.Combine(newDef, "IndexedDB"))) return;
            foreach (string sub in new[] { "IndexedDB", "Local Storage", "Session Storage" })
            {
                string src = Path.Combine(oldDef, sub);
                if (Directory.Exists(src)) CopyDir(src, Path.Combine(newDef, sub));
            }
        }
        catch { }
    }
    static void CopyDir(string src, string dst)
    {
        Directory.CreateDirectory(dst);
        foreach (string f in Directory.GetFiles(src)) { try { File.Copy(f, Path.Combine(dst, Path.GetFileName(f)), true); } catch { } }
        foreach (string d in Directory.GetDirectories(src)) CopyDir(d, Path.Combine(dst, Path.GetFileName(d)));
    }

    public static string LoaderDir()
    {   // native WebView2 loader for this processor, unpacked once next to the data
        string arch = RuntimeInformation.ProcessArchitecture == Architecture.Arm64 ? "arm64" : Environment.Is64BitProcess ? "x64" : "x86";
        string dir = Path.Combine(dataDir, "bin", arch);
        try
        {
            Directory.CreateDirectory(dir);
            string f = Path.Combine(dir, "WebView2Loader.dll");
            using (Stream rs = Assembly.GetExecutingAssembly().GetManifestResourceStream("bin/" + arch + "/WebView2Loader.dll"))
            {
                if (rs != null && (!File.Exists(f) || new FileInfo(f).Length != rs.Length))
                    using (FileStream fs = File.Create(f)) rs.CopyTo(fs);
            }
        }
        catch { }
        return dir;
    }

    // ------------------------------------------------------------------ tiny local web server
    static void AcceptLoop(TcpListener l)
    {
        while (true)
        {
            try { TcpClient c = l.AcceptTcpClient(); ThreadPool.QueueUserWorkItem(o => Handle((TcpClient)o), c); }
            catch { Thread.Sleep(50); }
        }
    }

    static string ReadLine(Stream s)
    {
        StringBuilder sb = new StringBuilder(); int b;
        while ((b = s.ReadByte()) != -1) { if (b == '\n') break; if (b != '\r') sb.Append((char)b); if (sb.Length > 16384) break; }
        return b == -1 && sb.Length == 0 ? null : sb.ToString();
    }

    static byte[] Get(string path)
    {
        lock (cache)
        {
            byte[] d; if (cache.TryGetValue(path, out d)) return d;
            string rn; if (!resNames.TryGetValue(path, out rn)) return null;
            using (Stream rs = Assembly.GetExecutingAssembly().GetManifestResourceStream(rn))
            using (MemoryStream ms = new MemoryStream()) { rs.CopyTo(ms); d = ms.ToArray(); }
            cache[path] = d; return d;
        }
    }

    static string Mime(string p)
    {
        switch (Path.GetExtension(p).ToLowerInvariant())
        {
            case ".html": return "text/html; charset=utf-8";
            case ".js": return "application/javascript; charset=utf-8";
            case ".json": return "application/json; charset=utf-8";
            case ".webmanifest": return "application/manifest+json";
            case ".css": return "text/css; charset=utf-8";
            case ".png": return "image/png";
            case ".jpg": case ".jpeg": return "image/jpeg";
            case ".svg": return "image/svg+xml";
            case ".ico": return "image/x-icon";
            case ".mp4": return "video/mp4";
            case ".mp3": return "audio/mpeg";
            case ".m4a": return "audio/mp4";
            case ".woff2": return "font/woff2";
            case ".txt": return "text/plain; charset=utf-8";
            default: return "application/octet-stream";
        }
    }

    static void Send(Stream s, string status, string type, byte[] body, int off, int len, string extra, bool head)
    {
        string h = "HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + len +
                   "\r\nCache-Control: no-cache\r\nAccept-Ranges: bytes\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n" + (extra ?? "") + "\r\n";
        byte[] hb = Encoding.ASCII.GetBytes(h);
        s.Write(hb, 0, hb.Length);
        if (!head && body != null && len > 0) s.Write(body, off, len);
        s.Flush();
    }

    static void Handle(TcpClient c)
    {
        try
        {
            c.ReceiveTimeout = 15000; c.SendTimeout = 60000;
            using (c)
            using (NetworkStream s = c.GetStream())
            {
                string req = ReadLine(s); if (string.IsNullOrEmpty(req)) return;
                Dictionary<string, string> hd = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                string line;
                while (!string.IsNullOrEmpty(line = ReadLine(s))) { int i = line.IndexOf(':'); if (i > 0) hd[line.Substring(0, i).Trim()] = line.Substring(i + 1).Trim(); }
                string[] parts = req.Split(' '); if (parts.Length < 2) return;
                bool head = parts[0] == "HEAD";
                if (parts[0] != "GET" && !head) { Send(s, "405 Method Not Allowed", "text/plain", null, 0, 0, null, false); return; }
                string path = parts[1]; int q = path.IndexOf('?'); if (q >= 0) path = path.Substring(0, q);
                path = Uri.UnescapeDataString(path).TrimStart('/'); if (path.Length == 0) path = "index.html";
                if (path == "__exit")
                {
                    if (!hd.ContainsKey("X-Massai")) { Send(s, "403 Forbidden", "text/plain", null, 0, 0, null, false); return; }
                    Send(s, "200 OK", "text/plain", null, 0, 0, null, false);
                    if (ui != null) ui.Post(o => Quit(), null);
                    return;
                }
                byte[] d = path.Contains("..") ? null : Get(path);
                if (d == null) { byte[] nf = Encoding.UTF8.GetBytes("404"); Send(s, "404 Not Found", "text/plain", nf, 0, nf.Length, null, head); return; }
                string type = Mime(path), range;
                if (hd.TryGetValue("Range", out range) && range.StartsWith("bytes="))
                {
                    string[] r = range.Substring(6).Split('-'); long a = 0, b = d.Length - 1;
                    if (r[0].Length > 0) a = long.Parse(r[0]); else if (r.Length > 1 && r[1].Length > 0) a = Math.Max(0, d.Length - long.Parse(r[1]));
                    if (r[0].Length > 0 && r.Length > 1 && r[1].Length > 0) b = Math.Min(long.Parse(r[1]), d.Length - 1);
                    if (a > b || a >= d.Length) { Send(s, "416 Range Not Satisfiable", type, null, 0, 0, "Content-Range: bytes */" + d.Length + "\r\n", false); return; }
                    Send(s, "206 Partial Content", type, d, (int)a, (int)(b - a + 1), "Content-Range: bytes " + a + "-" + b + "/" + d.Length + "\r\n", head);
                    return;
                }
                Send(s, "200 OK", type, d, 0, d.Length, null, head);
            }
        }
        catch { }
    }
}

// ------------------------------------------------------------------ the program window
class MainForm : Form
{
    readonly WebView2 wv = new WebView2();
    FormWindowState lastState; FormBorderStyle lastBorder; Rectangle lastBounds; bool full;

    public MainForm()
    {
        Text = Massai.TITLE;
        try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
        BackColor = Color.Black;
        MinimumSize = new Size(900, 600);
        Size = new Size(1400, 880);
        StartPosition = FormStartPosition.CenterScreen;
        WindowState = FormWindowState.Maximized;
        wv.Dock = DockStyle.Fill;
        wv.DefaultBackgroundColor = Color.Black;
        Controls.Add(wv);
        Load += async (s, e) =>
        {
            try
            {
                string udf = Path.Combine(Massai.dataDir, "WebView2");
                Massai.Migrate(udf);
                CoreWebView2EnvironmentOptions op = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required --disable-features=Translate");
                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, udf, op);
                await wv.EnsureCoreWebView2Async(env);
                CoreWebView2 c = wv.CoreWebView2;
                c.Settings.AreDevToolsEnabled = false;
                c.Settings.IsStatusBarEnabled = false;
                c.Settings.IsZoomControlEnabled = false;
                c.Settings.AreDefaultContextMenusEnabled = false;
                c.Settings.AreBrowserAcceleratorKeysEnabled = false;
                c.Settings.IsGeneralAutofillEnabled = false;
                c.Settings.IsPasswordAutosaveEnabled = false;
                c.PermissionRequested += (o, a) => { a.State = CoreWebView2PermissionState.Allow; };
                c.NewWindowRequested += (o, a) => { a.Handled = true; Massai.OpenExternal(a.Uri); };
                c.NavigationStarting += (o, a) =>
                {
                    string u = a.Uri ?? "";
                    if (u.StartsWith(Massai.ORIGIN) || u.StartsWith("about:") || u.StartsWith("data:") || u.StartsWith("blob:")) return;
                    a.Cancel = true; Massai.OpenExternal(u);   // WhatsApp, GitHub and other links open outside
                };
                c.ContainsFullScreenElementChanged += (o, a) => SetFull(c.ContainsFullScreenElement);
                c.WindowCloseRequested += (o, a) => Close();
                c.DocumentTitleChanged += (o, a) => { Text = Massai.TITLE; };
                c.WebMessageReceived += (o, a) =>
                {
                    string m = null; try { m = a.TryGetWebMessageAsString(); } catch { }
                    if (m == "intro:1") SetFull(true);                                   // the intro covers the whole screen
                    else if (m == "intro:0" && !c.ContainsFullScreenElement) SetFull(false);
                    else if (m == "full:1") SetFull(true); else if (m == "full:0") SetFull(false);
                };
                wv.Source = new Uri(Massai.URL);
            }
            catch (Exception ex)
            {
                Massai.Msg("MASSAI MIX imeshindwa kufungua dirisha lake, itafunguka kwenye kivinjari:\n" + ex.Message);
                Hide(); ShowInTaskbar = false; Massai.StartFallback();
            }
        };
        KeyPreview = true;
    }

    void SetFull(bool on)
    {
        if (on == full) return; full = on;
        if (on)
        {
            lastState = WindowState; lastBorder = FormBorderStyle; lastBounds = Bounds;
            FormBorderStyle = FormBorderStyle.None; WindowState = FormWindowState.Normal;
            Bounds = Screen.FromControl(this).Bounds; TopMost = true;
        }
        else
        {
            TopMost = false; FormBorderStyle = lastBorder; Bounds = lastBounds; WindowState = lastState;
        }
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        base.OnFormClosed(e);
        Application.Exit();
        Environment.Exit(0);
    }
}
