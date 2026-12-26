// MASSAI VIDEO PLAYER - toleo la PC (Windows .exe) - PROGRAMU HALISI
// Edwin Brown Massai, Copyright (c) 2026. All rights reserved. Haters make us perfect
// Programu inabeba player yote na ffmpeg ndani yake. Inaonyesha player kwenye DIRISHA LAKE (Microsoft WebView2)
// na ina seva ndogo ya ndani (127.0.0.1 tu, yenye ufunguo wa siri) inayosoma video moja kwa moja kutoka kwenye diski,
// na kubadilisha kwa ffmpeg aina ambazo kivinjari hakiwezi (AVI, WMV, FLV, MPEG, HEVC, VOB, RMVB ...).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("MASSAI VIDEO PLAYER")]
[assembly: AssemblyDescription("MASSAI VIDEO PLAYER")]
[assembly: AssemblyCompany("Edwin Brown Massai")]
[assembly: AssemblyProduct("MASSAI VIDEO PLAYER")]
[assembly: AssemblyCopyright("Edwin Brown Massai (c) 2026. All rights reserved. Haters make us perfect")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class Massai
{
    public const int PORT = 47097;
    public const string NAME = "MASSAI VIDEO PLAYER";
    public const string TITLE = "MASSAI VIDEO PLAYER";
    public static readonly string ORIGIN = "http://127.0.0.1:" + PORT;
    public static string KEY;
    public static string URL { get { return ORIGIN + "/index.html?k=" + KEY; } }
    static readonly Dictionary<string, byte[]> cache = new Dictionary<string, byte[]>();
    static readonly Dictionary<string, string> resNames = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
    public static string dataDir;
    public static SynchronizationContext ui;
    public static MainForm mainForm;
    static bool serveOnly;
    static Process browser;
    public static List<string> startFiles = new List<string>();

    [DllImport("user32.dll")] static extern IntPtr FindWindow(string cls, string title);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool DeleteFile(string path);
    [DllImport("shell32.dll")] static extern void SHChangeNotify(int e, int f, IntPtr a, IntPtr b);
    const string UNINST = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\MASSAI VIDEO PLAYER";
    const string PROGID = "MassaiVideoPlayer.Media";
    static string installDir, installedExe;
    public static readonly string[] MEDIA = { ".mp4", ".m4v", ".mkv", ".webm", ".mov", ".avi", ".wmv", ".asf", ".flv", ".f4v", ".3gp", ".3g2", ".ts", ".m2ts", ".mts", ".mpg", ".mpeg", ".mpe", ".vob", ".ogv", ".divx", ".xvid", ".rm", ".rmvb", ".dv", ".mxf",
        ".mp3", ".m4a", ".aac", ".wav", ".flac", ".ogg", ".oga", ".opus", ".wma", ".amr", ".ape", ".aiff", ".aif", ".ac3", ".dts", ".mka" };
    public static readonly string[] SUBS = { ".srt", ".vtt", ".ass", ".ssa", ".sub" };

    [STAThread]
    static void Main(string[] args)
    {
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
        string la = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        dataDir = Path.Combine(la, NAME);
        installDir = Path.Combine(la, "Programs", NAME); installedExe = Path.Combine(installDir, NAME + ".exe");
        try { Directory.CreateDirectory(dataDir); } catch { }
        foreach (string a in args) if (!a.StartsWith("--") && (File.Exists(a) || Directory.Exists(a))) startFiles.Add(Path.GetFullPath(a));
        bool first;
        Mutex mtx = new Mutex(true, "MASSAI_VIDEO_PLAYER_PC_SINGLE", out first);
        if (!serveOnly) Application.EnableVisualStyles();
        if (args.Length > 0 && args[0] == "--uninstall") { Uninstall(first, args.Length > 1 && args[1] == "--quiet"); return; }
        if (!first && !serveOnly)
        {   // already open: hand over the files (Open with / double-click) and bring its window to the front
            if (startFiles.Count > 0) Handover(startFiles);
            IntPtr h = FindWindow(null, TITLE);
            if (h != IntPtr.Zero) { ShowWindow(h, 9); SetForegroundWindow(h); }
            return;
        }
        // started from a download (ZIP, Downloads, Desktop...): install or update the copy in AppData\Local\Programs, then run that one
        if (!serveOnly && !SamePath(Application.ExecutablePath, installedExe))
        {
            bool had = File.Exists(installedExe);
            try
            {
                Directory.CreateDirectory(installDir);
                File.Copy(Application.ExecutablePath, installedExe, true);
                DeleteFile(installedExe + ":Zone.Identifier");
                Register(); Shortcuts(true); Associate(false);
                mtx.ReleaseMutex(); mtx.Dispose();
                Process.Start(new ProcessStartInfo(installedExe) { UseShellExecute = true, WorkingDirectory = installDir, Arguments = string.Join(" ", startFiles.Select(f => "\"" + f + "\"")) });
                return;
            }
            catch (Exception ex) { Msg((had ? "Imeshindwa kusasisha MASSAI VIDEO PLAYER iliyosakinishwa" : "Imeshindwa kusakinisha MASSAI VIDEO PLAYER") + " (" + ex.Message + ").\nItafunguka kutoka hapa ilipo."); }
        }

        KEY = Hex(16);
        try { File.WriteAllText(Path.Combine(dataDir, "instance.key"), KEY); } catch { }
        foreach (string n in Assembly.GetExecutingAssembly().GetManifestResourceNames())
        {
            string k = n.Replace('\\', '/');
            if (k.StartsWith("app/")) resNames[k.Substring(4)] = n;
        }
        TcpListener listener;
        try { listener = new TcpListener(IPAddress.Loopback, PORT); listener.Start(); }
        catch (Exception ex) { Msg("Mlango (port) " + PORT + " unatumiwa na programu nyingine.\nFunga programu hiyo kisha jaribu tena.\n\n" + ex.Message); return; }
        Thread t = new Thread(() => AcceptLoop(listener)); t.IsBackground = true; t.Start();
        ThreadPool.QueueUserWorkItem(o => FF.Ensure());   // unpack ffmpeg while the window opens
        if (serveOnly) { Console.WriteLine("MASSAI VIDEO PLAYER serving " + URL); Thread.Sleep(Timeout.Infinite); return; }

        Application.SetCompatibleTextRenderingDefault(false);
        ui = new WindowsFormsSynchronizationContext();
        SynchronizationContext.SetSynchronizationContext(ui);
        if (SamePath(Application.ExecutablePath, installedExe)) { Register(); Shortcuts(false); }

        try { CoreWebView2Environment.SetLoaderDllFolderPath(LoaderDir()); } catch { }
        string ver = "unknown";
        try { ver = CoreWebView2Environment.GetAvailableBrowserVersionString(); }
        catch (WebView2RuntimeNotFoundException) { ver = null; }
        catch { ver = "unknown"; }
        if (string.IsNullOrEmpty(ver))
        {
            Msg("Kompyuta hii haina Microsoft WebView2 Runtime, kwa hiyo MASSAI VIDEO PLAYER itafunguka kwenye dirisha la kivinjari.\n\nIli ipate dirisha lake halisi, sakinisha \"WebView2 Runtime\" kutoka tovuti ya Microsoft.");
            Fallback(); GC.KeepAlive(mtx); return;
        }
        mainForm = new MainForm();
        Application.Run(mainForm);
        GC.KeepAlive(mtx);
    }

    static string Hex(int n) { byte[] b = new byte[n]; using (RandomNumberGenerator r = RandomNumberGenerator.Create()) r.GetBytes(b); return BitConverter.ToString(b).Replace("-", "").ToLowerInvariant(); }

    // a second copy (Open with...) gives its files to the copy that is already running
    static void Handover(List<string> files)
    {
        try
        {
            string key = File.ReadAllText(Path.Combine(dataDir, "instance.key")).Trim();
            foreach (string f in files)
            {
                using (TcpClient c = new TcpClient("127.0.0.1", PORT))
                using (NetworkStream s = c.GetStream())
                {
                    byte[] r = Encoding.ASCII.GetBytes("GET /__open?k=" + key + "&p=" + Uri.EscapeDataString(f) + " HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n");
                    s.Write(r, 0, r.Length); s.ReadByte();
                }
            }
        }
        catch { }
    }

    public static void Msg(string m) { if (!serveOnly) MessageBox.Show(m, NAME, MessageBoxButtons.OK, MessageBoxIcon.Information); else Console.WriteLine(m); }
    public static void Quit()
    {
        FF.KillStream();
        try { if (mainForm != null && !mainForm.IsDisposed) { mainForm.Close(); return; } } catch { }
        try { if (browser != null && !browser.HasExited) { browser.CloseMainWindow(); if (!browser.WaitForExit(2500)) browser.Kill(); } } catch { }
        Application.Exit(); Environment.Exit(0);
    }
    public static void OpenExternal(string url) { try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { } }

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
        w.Tick += (s, e) => { try { if (browser.HasExited) { FF.KillStream(); Application.Exit(); Environment.Exit(0); } } catch { } };
        w.Start(); return true;
    }
    static void Fallback() { if (LaunchBrowser()) Application.Run(); else Thread.Sleep(Timeout.Infinite); }
    public static void StartFallback() { LaunchBrowser(); }
    static bool SamePath(string a, string b) { try { return string.Equals(Path.GetFullPath(a).TrimEnd('\\'), Path.GetFullPath(b).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase); } catch { return false; } }

    static string AppVersion()
    {
        try
        {
            byte[] d = Get("js/core.js"); string t = Encoding.UTF8.GetString(d); int i = t.IndexOf("APP_VER = \"");
            if (i >= 0) { i += 11; return t.Substring(i, t.IndexOf('"', i) - i); }
        }
        catch { }
        return "1.0";
    }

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
                k.SetValue("URLInfoAbout", "https://edwinmasai-collab.github.io/massai-mix/player/");
                k.SetValue("HelpLink", "https://wa.me/255762083408");
                k.SetValue("Contact", "WhatsApp +255 762 083 408 | Call/SMS +255 711 509 830 | +255 502 256");
                k.SetValue("Comments", "MASSAI VIDEO PLAYER. Haters make us perfect");
                k.SetValue("NoModify", 1, RegistryValueKind.DWord);
                k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                try { k.SetValue("EstimatedSize", (int)(new FileInfo(installedExe).Length / 1024) + 120000, RegistryValueKind.DWord); } catch { }
                if (k.GetValue("InstallDate") == null) k.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd"));
            }
        }
        catch { }
    }

    // "Open with" for every video/audio type (only for this user, no administrator needed; does not steal the default player)
    public static void Associate(bool notify)
    {
        try
        {
            string exe = File.Exists(installedExe) ? installedExe : Application.ExecutablePath;
            using (RegistryKey p = Registry.CurrentUser.CreateSubKey(@"Software\Classes\" + PROGID))
            {
                p.SetValue("", "Video / Sauti (MASSAI VIDEO PLAYER)");
                p.SetValue("FriendlyTypeName", "MASSAI VIDEO PLAYER");
                using (RegistryKey ic = p.CreateSubKey("DefaultIcon")) ic.SetValue("", exe + ",0");
                using (RegistryKey c = p.CreateSubKey(@"shell\open\command")) c.SetValue("", "\"" + exe + "\" \"%1\"");
                using (RegistryKey c = p.CreateSubKey(@"shell\open")) c.SetValue("FriendlyAppName", "MASSAI VIDEO PLAYER");
            }
            using (RegistryKey a = Registry.CurrentUser.CreateSubKey(@"Software\Classes\Applications\" + NAME + ".exe"))
            {
                a.SetValue("FriendlyAppName", "MASSAI VIDEO PLAYER");
                using (RegistryKey c = a.CreateSubKey(@"shell\open\command")) c.SetValue("", "\"" + exe + "\" \"%1\"");
                using (RegistryKey st = a.CreateSubKey("SupportedTypes")) foreach (string e in MEDIA) st.SetValue(e, "");
            }
            foreach (string e in MEDIA)
                using (RegistryKey o = Registry.CurrentUser.CreateSubKey(@"Software\Classes\" + e + @"\OpenWithProgids")) o.SetValue(PROGID, new byte[0], RegistryValueKind.None);
            if (notify) SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero);
        }
        catch { }
    }
    static void Unassociate()
    {
        try { Registry.CurrentUser.DeleteSubKeyTree(@"Software\Classes\" + PROGID, false); } catch { }
        try { Registry.CurrentUser.DeleteSubKeyTree(@"Software\Classes\Applications\" + NAME + ".exe", false); } catch { }
        foreach (string e in MEDIA) try { using (RegistryKey o = Registry.CurrentUser.OpenSubKey(@"Software\Classes\" + e + @"\OpenWithProgids", true)) if (o != null) o.DeleteValue(PROGID, false); } catch { }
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
        if (!first) { Msg("Funga MASSAI VIDEO PLAYER kwanza (kitufe cha ⏻), kisha jaribu kuiondoa tena."); return; }
        bool wipe = false;
        if (!quiet)
        {
            if (MessageBox.Show("Ondoa MASSAI VIDEO PLAYER kwenye kompyuta hii?", NAME, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            DialogResult d = MessageBox.Show("Futa pia historia, orodha na mipangilio yako?\n\nYES - futa kila kitu\nNO - acha zibaki (ukisakinisha tena zitarudi)\n\n(Video zako kwenye diski HAZIGUSWI kamwe.)", NAME, MessageBoxButtons.YesNoCancel, MessageBoxIcon.Warning);
            if (d == DialogResult.Cancel) return; wipe = d == DialogResult.Yes;
        }
        try { File.Delete(DesktopLnk()); } catch { }
        try { Directory.Delete(StartDir(), true); } catch { }
        try { Registry.CurrentUser.DeleteSubKeyTree(UNINST, false); } catch { }
        Unassociate();
        try { File.Delete(Path.Combine(dataDir, "installed.txt")); } catch { }
        string cmd = "/c ping 127.0.0.1 -n 3 > nul & rmdir /s /q \"" + installDir + "\" & rmdir /s /q \"" + Path.Combine(dataDir, "ffmpeg") + "\"" + (wipe ? " & rmdir /s /q \"" + dataDir + "\"" : "");
        try { Process.Start(new ProcessStartInfo("cmd.exe", cmd) { CreateNoWindow = true, UseShellExecute = false, WindowStyle = ProcessWindowStyle.Hidden }); } catch { }
        if (!quiet) MessageBox.Show("MASSAI VIDEO PLAYER imeondolewa." + (wipe ? "" : "\nHistoria na mipangilio yako bado imehifadhiwa."), NAME, MessageBoxButtons.OK, MessageBoxIcon.Information);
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
        st.InvokeMember("Description", BindingFlags.SetProperty, null, s, new object[] { "MASSAI VIDEO PLAYER - Edwin Brown Massai" });
        st.InvokeMember("Save", BindingFlags.InvokeMethod, null, s, null);
    }
    public static string LoaderDir()
    {
        string arch = RuntimeInformation.ProcessArchitecture == Architecture.Arm64 ? "arm64" : Environment.Is64BitProcess ? "x64" : "x86";
        string dir = Path.Combine(dataDir, "bin", arch);
        try
        {
            Directory.CreateDirectory(dir);
            string f = Path.Combine(dir, "WebView2Loader.dll");
            using (Stream rs = Assembly.GetExecutingAssembly().GetManifestResourceStream("bin/" + arch + "/WebView2Loader.dll"))
                if (rs != null && (!File.Exists(f) || new FileInfo(f).Length != rs.Length)) using (FileStream fs = File.Create(f)) rs.CopyTo(fs);
        }
        catch { }
        return dir;
    }

    // ------------------------------------------------------------------ files: lists for the player
    public static string FileJson(IEnumerable<string> paths)
    {
        StringBuilder sb = new StringBuilder("["); bool firstItem = true;
        foreach (string p in paths)
        {
            try
            {
                FileInfo fi = new FileInfo(p); if (!fi.Exists) continue;
                if (!firstItem) sb.Append(','); firstItem = false;
                sb.Append("{\"path\":").Append(J(fi.FullName)).Append(",\"name\":").Append(J(fi.Name)).Append(",\"size\":").Append(fi.Length)
                  .Append(",\"mtime\":").Append((long)(fi.LastWriteTimeUtc - new DateTime(1970, 1, 1)).TotalMilliseconds).Append('}');
            }
            catch { }
        }
        return sb.Append(']').ToString();
    }
    public static string J(string s)
    {
        StringBuilder b = new StringBuilder("\"");
        foreach (char c in s ?? "")
        {
            if (c == '"' || c == '\\') b.Append('\\').Append(c);
            else if (c < 32) b.Append("\\u").Append(((int)c).ToString("x4"));
            else b.Append(c);
        }
        return b.Append('"').ToString();
    }
    public static bool IsMedia(string p) { string e = Path.GetExtension(p).ToLowerInvariant(); return Array.IndexOf(MEDIA, e) >= 0; }
    public static bool IsSub(string p) { string e = Path.GetExtension(p).ToLowerInvariant(); return Array.IndexOf(SUBS, e) >= 0; }
    // natural order: "Episode 2" before "Episode 10"
    public static int Natural(string a, string b)
    {
        int i = 0, j = 0;
        while (i < a.Length && j < b.Length)
        {
            if (char.IsDigit(a[i]) && char.IsDigit(b[j]))
            {
                int si = i, sj = j; while (i < a.Length && char.IsDigit(a[i])) i++; while (j < b.Length && char.IsDigit(b[j])) j++;
                string na = a.Substring(si, i - si).TrimStart('0'), nb = b.Substring(sj, j - sj).TrimStart('0');
                if (na.Length != nb.Length) return na.Length - nb.Length;
                int c = string.CompareOrdinal(na, nb); if (c != 0) return c;
            }
            else { int c = char.ToLowerInvariant(a[i]).CompareTo(char.ToLowerInvariant(b[j])); if (c != 0) return c; i++; j++; }
        }
        return (a.Length - i) - (b.Length - j);
    }
    public static List<string> Expand(IEnumerable<string> paths, Action<int> progress)
    {
        List<string> outp = new List<string>();
        foreach (string p in paths)
        {
            if (File.Exists(p)) { if (IsMedia(p) || IsSub(p)) outp.Add(p); }
            else if (Directory.Exists(p))
            {
                List<string> found = new List<string>(); Stack<string> st = new Stack<string>(); st.Push(p);
                while (st.Count > 0 && found.Count < 20000)
                {
                    string d = st.Pop();
                    try { foreach (string f in Directory.GetFiles(d)) if (IsMedia(f)) found.Add(f); } catch { }
                    try { foreach (string s in Directory.GetDirectories(d)) { string nm = Path.GetFileName(s); if (!nm.StartsWith(".") && !nm.StartsWith("$")) st.Push(s); } } catch { }
                    if (progress != null && found.Count % 50 == 0) progress(found.Count);
                }
                found.Sort(Natural); outp.AddRange(found);
            }
        }
        return outp;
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
        while ((b = s.ReadByte()) != -1) { if (b == '\n') break; if (b != '\r') sb.Append((char)b); if (sb.Length > 32768) break; }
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
    public static string Mime(string p)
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
            case ".woff2": return "font/woff2";
            case ".mp4": case ".m4v": case ".mov": case ".3gp": case ".3g2": return "video/mp4";
            case ".webm": case ".mkv": return "video/webm";
            case ".ogv": return "video/ogg";
            case ".mp3": return "audio/mpeg";
            case ".m4a": case ".aac": return "audio/mp4";
            case ".wav": return "audio/wav";
            case ".flac": return "audio/flac";
            case ".ogg": case ".oga": case ".opus": return "audio/ogg";
            case ".srt": case ".ass": case ".ssa": case ".sub": case ".txt": return "text/plain; charset=utf-8";
            case ".vtt": return "text/vtt; charset=utf-8";
            default: return "application/octet-stream";
        }
    }
    public static void Head(Stream s, string status, string type, long len, string extra)
    {
        string h = "HTTP/1.1 " + status + "\r\nContent-Type: " + type + (len >= 0 ? "\r\nContent-Length: " + len : "") +
                   "\r\nCache-Control: no-cache\r\nAccept-Ranges: bytes\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n" + (extra ?? "") + "\r\n";
        byte[] hb = Encoding.UTF8.GetBytes(h); s.Write(hb, 0, hb.Length);
    }
    public static void Send(Stream s, string status, string type, byte[] body, int off, int len, string extra, bool head)
    {
        Head(s, status, type, len, extra);
        if (!head && body != null && len > 0) s.Write(body, off, len);
        s.Flush();
    }
    public static void Text(Stream s, string status, string type, string body) { byte[] b = Encoding.UTF8.GetBytes(body ?? ""); Send(s, status, type, b, 0, b.Length, null, false); }

    static Dictionary<string, string> Query(string q)
    {
        Dictionary<string, string> d = new Dictionary<string, string>();
        foreach (string kv in q.Split('&'))
        {
            if (kv.Length == 0) continue; int i = kv.IndexOf('=');
            string k = i < 0 ? kv : kv.Substring(0, i), v = i < 0 ? "" : kv.Substring(i + 1);
            try { d[Uri.UnescapeDataString(k.Replace('+', ' '))] = Uri.UnescapeDataString(v.Replace('+', ' ')); } catch { }
        }
        return d;
    }

    static void Handle(TcpClient c)
    {
        try
        {
            c.ReceiveTimeout = 20000; c.SendTimeout = 120000; c.NoDelay = true;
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
                string path = parts[1], qs = ""; int q = path.IndexOf('?'); if (q >= 0) { qs = path.Substring(q + 1); path = path.Substring(0, q); }
                path = Uri.UnescapeDataString(path).TrimStart('/'); if (path.Length == 0) path = "index.html";
                Dictionary<string, string> a = Query(qs);
                string key; a.TryGetValue("k", out key);
                bool ok = KEY != null && key == KEY;
                string range; hd.TryGetValue("Range", out range);
                switch (path)
                {
                    case "__open":
                        if (!ok) { Text(s, "403 Forbidden", "text/plain", "no"); return; }
                        Text(s, "200 OK", "text/plain", "ok");
                        if (mainForm != null) { string p = a.ContainsKey("p") ? a["p"] : null; if (p != null) ui.Post(o => mainForm.Open(new List<string> { p }, false), null); }
                        return;
                    case "f": if (!ok) break; FileServe(s, a["p"], range, head); return;
                    case "probe": if (!ok) break; Text(s, "200 OK", "application/json; charset=utf-8", FF.Probe(a["p"])); return;
                    case "thumb": if (!ok) break; FF.Thumb(s, a["p"], a.ContainsKey("t") ? a["t"] : "5", a.ContainsKey("w") ? a["w"] : "320"); return;
                    case "sub": if (!ok) break; FF.Sub(s, a["p"], a.ContainsKey("i") ? a["i"] : "0"); return;
                    case "side": if (!ok) break; Text(s, "200 OK", "application/json; charset=utf-8", Side(a["p"])); return;
                    case "tx": if (!ok) break; FF.Stream(s, a); return;
                }
                if (path == "f" || path == "probe" || path == "thumb" || path == "sub" || path == "side" || path == "tx") { Text(s, "403 Forbidden", "text/plain", "no"); return; }
                byte[] d = path.Contains("..") ? null : Get(path);
                if (d == null) { Text(s, "404 Not Found", "text/plain", "404"); return; }
                Send(s, "200 OK", Mime(path), d, 0, d.Length, null, head);
            }
        }
        catch { }
    }

    // big video files straight from the disk, in pieces (seeking works at once, nothing is copied)
    static void FileServe(Stream s, string p, string range, bool head)
    {
        FileStream fs;
        try { fs = new FileStream(p, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, 1 << 16, FileOptions.SequentialScan); }
        catch { Text(s, "404 Not Found", "text/plain", "404"); return; }
        using (fs)
        {
            long n = fs.Length, from = 0, to = n - 1; bool part = false;
            if (!string.IsNullOrEmpty(range) && range.StartsWith("bytes="))
            {
                string[] r = range.Substring(6).Split(',')[0].Split('-');
                try
                {
                    if (r[0].Length > 0) from = long.Parse(r[0]); else if (r.Length > 1 && r[1].Length > 0) from = Math.Max(0, n - long.Parse(r[1]));
                    if (r[0].Length > 0 && r.Length > 1 && r[1].Length > 0) to = Math.Min(long.Parse(r[1]), n - 1);
                }
                catch { }
                if (from >= n || from > to) { Head(s, "416 Range Not Satisfiable", Mime(p), 0, "Content-Range: bytes */" + n + "\r\n"); return; }
                part = true;
            }
            long len = to - from + 1;
            Head(s, part ? "206 Partial Content" : "200 OK", Mime(p), len, part ? "Content-Range: bytes " + from + "-" + to + "/" + n + "\r\n" : null);
            if (head) return;
            fs.Position = from; byte[] buf = new byte[1 << 18];
            while (len > 0) { int k = fs.Read(buf, 0, (int)Math.Min(buf.Length, len)); if (k <= 0) break; s.Write(buf, 0, k); len -= k; }
            s.Flush();
        }
    }
    // subtitle files lying next to the video (Movie.srt, Movie.en.srt, Movie.swa.ass ...)
    static string Side(string p)
    {
        List<string> l = new List<string>();
        try
        {
            string dir = Path.GetDirectoryName(p), b = Path.GetFileNameWithoutExtension(p).ToLowerInvariant();
            foreach (string f in Directory.GetFiles(dir))
                if (IsSub(f) && Path.GetFileNameWithoutExtension(f).ToLowerInvariant().StartsWith(b)) l.Add(f);
            string subs = Path.Combine(dir, "Subs"); if (Directory.Exists(subs)) foreach (string f in Directory.GetFiles(subs)) if (IsSub(f)) l.Add(f);
        }
        catch { }
        return "[" + string.Join(",", l.Select(J)) + "]";
    }
}

// ------------------------------------------------------------------ ffmpeg / ffprobe (carried inside the .exe)
static class FF
{
    static string dir; static readonly object lk = new object();
    static Process cur; static readonly object curLk = new object();
    static readonly SemaphoreSlim thumbGate = new SemaphoreSlim(2);
    static readonly Dictionary<string, byte[]> thumbs = new Dictionary<string, byte[]>();
    static readonly Dictionary<string, string> probes = new Dictionary<string, string>();

    public static bool Ensure()
    {
        lock (lk)
        {
            if (dir != null) return File.Exists(Path.Combine(dir, "ffmpeg.exe"));
            try
            {
                using (Stream rs = Assembly.GetExecutingAssembly().GetManifestResourceStream("ffmpeg.zip"))
                {
                    if (rs == null) { dir = ""; return false; }
                    string d = Path.Combine(Massai.dataDir, "ffmpeg", rs.Length.ToString());
                    if (!File.Exists(Path.Combine(d, "ffmpeg.exe")) || !File.Exists(Path.Combine(d, "ok.txt")))
                    {
                        string tmp = d + ".tmp"; try { if (Directory.Exists(tmp)) Directory.Delete(tmp, true); } catch { }
                        Directory.CreateDirectory(tmp);
                        using (ZipArchive z = new ZipArchive(rs, ZipArchiveMode.Read))
                            foreach (ZipArchiveEntry e in z.Entries)
                            {
                                if (string.IsNullOrEmpty(e.Name)) continue;
                                using (Stream es = e.Open()) using (FileStream o = File.Create(Path.Combine(tmp, e.Name))) es.CopyTo(o);
                            }
                        File.WriteAllText(Path.Combine(tmp, "ok.txt"), "ok");
                        try { if (Directory.Exists(d)) Directory.Delete(d, true); } catch { }
                        Directory.Move(tmp, d);
                        try { foreach (string old in Directory.GetDirectories(Path.Combine(Massai.dataDir, "ffmpeg"))) if (old != d) Directory.Delete(old, true); } catch { }
                    }
                    dir = d;
                }
            }
            catch { dir = ""; }
            return dir.Length > 0 && File.Exists(Path.Combine(dir, "ffmpeg.exe"));
        }
    }
    static string Exe(string n) { Ensure(); return string.IsNullOrEmpty(dir) ? null : Path.Combine(dir, n + ".exe"); }
    static Process Start(string exe, string args)
    {
        ProcessStartInfo i = new ProcessStartInfo(exe, args) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true, WorkingDirectory = dir };
        Process p = Process.Start(i);
        p.ErrorDataReceived += (s, e) => { }; p.BeginErrorReadLine();
        try { p.PriorityClass = ProcessPriorityClass.AboveNormal; } catch { }
        return p;
    }
    static byte[] RunBytes(string exe, string args, int ms)
    {
        using (Process p = Start(exe, args))
        using (MemoryStream m = new MemoryStream())
        {
            Thread t = new Thread(() => { try { p.StandardOutput.BaseStream.CopyTo(m); } catch { } }); t.IsBackground = true; t.Start();
            if (!t.Join(ms)) { try { p.Kill(); } catch { } t.Join(1000); }
            try { p.WaitForExit(2000); } catch { }
            return m.ToArray();
        }
    }
    static string Q(string p) { return "\"" + p.Replace("\"", "") + "\""; }
    static bool IsUrl(string p) { return p.Contains("://"); }

    public static string Probe(string p)
    {
        lock (probes) { string c; if (probes.TryGetValue(p, out c)) return c; }
        string exe = Exe("ffprobe"); if (exe == null) return "{}";
        string r = Encoding.UTF8.GetString(RunBytes(exe, "-v error -hide_banner -show_format -show_streams -of json " + (IsUrl(p) ? "-rw_timeout 8000000 " : "") + Q(p), 25000)).Trim();
        if (r.Length == 0 || r[0] != '{') r = "{}";
        lock (probes) { if (probes.Count > 500) probes.Clear(); probes[p] = r; }
        return r;
    }

    public static void Thumb(Stream s, string p, string t, string w)
    {
        string k = p + "|" + t + "|" + w; byte[] img;
        lock (thumbs) thumbs.TryGetValue(k, out img);
        if (img == null)
        {
            string exe = Exe("ffmpeg"); if (exe == null) { Massai.Text(s, "404 Not Found", "text/plain", ""); return; }
            double tt; double.TryParse(t, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out tt);
            int ww; int.TryParse(w, out ww); if (ww < 64 || ww > 640) ww = 320;
            if (!thumbGate.Wait(15000)) { Massai.Text(s, "503 Busy", "text/plain", ""); return; }
            try { img = RunBytes(exe, "-hide_banner -loglevel error -nostdin -ss " + tt.ToString("0.###", System.Globalization.CultureInfo.InvariantCulture) + " -i " + Q(p) + " -map 0:v:0 -frames:v 1 -vf \"scale=" + ww + ":-2\" -q:v 5 -f image2pipe -c:v mjpeg pipe:1", 12000); }
            finally { thumbGate.Release(); }
            if (img.Length == 0 && tt > 1)
            {   // asked past the end: try the very start
                try { img = RunBytes(exe, "-hide_banner -loglevel error -nostdin -i " + Q(p) + " -map 0:v:0 -frames:v 1 -vf \"scale=" + ww + ":-2\" -q:v 5 -f image2pipe -c:v mjpeg pipe:1", 12000); } catch { }
            }
            lock (thumbs) { if (thumbs.Count > 1500) thumbs.Clear(); thumbs[k] = img; }
        }
        if (img.Length == 0) { Massai.Text(s, "404 Not Found", "text/plain", ""); return; }
        Massai.Send(s, "200 OK", "image/jpeg", img, 0, img.Length, "Cache-Control: max-age=86400\r\n", false);
    }

    public static void Sub(Stream s, string p, string i)
    {
        string exe = Exe("ffmpeg"); if (exe == null) { Massai.Text(s, "404 Not Found", "text/plain", ""); return; }
        int n; int.TryParse(i, out n);
        byte[] b = RunBytes(exe, "-hide_banner -loglevel error -nostdin -i " + Q(p) + " -map 0:s:" + n + " -f webvtt pipe:1", 90000);
        Massai.Send(s, "200 OK", "text/vtt; charset=utf-8", b, 0, b.Length, null, false);
    }

    public static void KillStream() { lock (curLk) { try { if (cur != null && !cur.HasExited) cur.Kill(); } catch { } cur = null; } }

    // live conversion to fragmented MP4 that the built-in engine can always play
    public static void Stream(Stream s, Dictionary<string, string> a)
    {
        string exe = Exe("ffmpeg"); if (exe == null) { Massai.Text(s, "404 Not Found", "text/plain", "ffmpeg"); return; }
        string p = a["p"], v = a.ContainsKey("v") ? a["v"] : "enc", ql = a.ContainsKey("q") ? a["q"] : "auto";
        double ss; double.TryParse(a.ContainsKey("ss") ? a["ss"] : "0", System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out ss);
        int ai = 0; if (a.ContainsKey("a")) int.TryParse(a["a"], out ai);
        int burn = -1; if (a.ContainsKey("burn")) int.TryParse(a["burn"], out burn);
        StringBuilder g = new StringBuilder("-hide_banner -loglevel error -nostdin ");
        if (IsUrl(p)) g.Append("-rw_timeout 15000000 "); else g.Append("-fflags +genpts ");
        if (ss > 0) g.Append("-ss ").Append(ss.ToString("0.###", System.Globalization.CultureInfo.InvariantCulture)).Append(' ');
        g.Append("-i ").Append(Q(p)).Append(' ');
        string preset = ql == "fast" ? "ultrafast" : ql == "high" ? "fast" : "veryfast", crf = ql == "fast" ? "24" : ql == "high" ? "18" : "21", maxw = ql == "fast" ? "1280" : ql == "high" ? "3840" : "1920";
        if (v == "none") g.Append("-vn ");
        else if (burn >= 0)
            g.Append("-filter_complex \"[0:v:0][0:s:" + burn + "]overlay,scale='min(" + maxw + ",iw)':-2,format=yuv420p[vo]\" -map \"[vo]\" -c:v libx264 -preset " + preset + " -crf " + crf + " -g 60 ");
        else if (v == "copy") g.Append("-map 0:v:0 -c:v copy ");
        else g.Append("-map 0:v:0 -vf \"scale='min(" + maxw + ",iw)':-2,format=yuv420p\" -c:v libx264 -preset " + preset + " -crf " + crf + " -g 60 -tune fastdecode ");
        g.Append("-map 0:a:" + ai + "? -c:a aac -b:a 192k -ac 2 -sn -dn -max_muxing_queue_size 4096 ");
        g.Append("-movflags frag_keyframe+empty_moov+default_base_moof -frag_duration 2000000 -f mp4 pipe:1");
        KillStream();   // only one live conversion at a time (seeking starts a new one)
        Process pr;
        try { pr = Start(exe, g.ToString()); } catch { Massai.Text(s, "500 Error", "text/plain", "ffmpeg"); return; }
        lock (curLk) cur = pr;
        try
        {
            Massai.Head(s, "200 OK", "video/mp4", -1, null);
            Stream o = pr.StandardOutput.BaseStream; byte[] buf = new byte[1 << 17]; int n;
            while ((n = o.Read(buf, 0, buf.Length)) > 0) s.Write(buf, 0, n);
            s.Flush();
        }
        catch { }
        finally { try { if (!pr.HasExited) pr.Kill(); } catch { } lock (curLk) if (cur == pr) cur = null; try { pr.Dispose(); } catch { } }
    }
}

// ------------------------------------------------------------------ the program window
class MainForm : Form
{
    readonly WebView2 wv = new WebView2();
    FormWindowState lastState; FormBorderStyle lastBorder; Rectangle lastBounds; bool full, ready;
    List<string> pending = new List<string>();

    public MainForm()
    {
        Text = Massai.TITLE;
        try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
        BackColor = Color.Black; MinimumSize = new Size(800, 520); Size = new Size(1360, 840);
        StartPosition = FormStartPosition.CenterScreen; WindowState = FormWindowState.Maximized;
        wv.Dock = DockStyle.Fill; wv.DefaultBackgroundColor = Color.Black; Controls.Add(wv);
        pending.AddRange(Massai.startFiles);
        Load += async (s, e) =>
        {
            try
            {
                string udf = Path.Combine(Massai.dataDir, "WebView2");
                CoreWebView2EnvironmentOptions op = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required --disable-features=Translate --enable-features=PlatformHEVCDecoderSupport");
                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, udf, op);
                await wv.EnsureCoreWebView2Async(env);
                CoreWebView2 c = wv.CoreWebView2;
                c.Settings.AreDevToolsEnabled = false; c.Settings.IsStatusBarEnabled = false; c.Settings.IsZoomControlEnabled = false;
                c.Settings.AreDefaultContextMenusEnabled = false; c.Settings.AreBrowserAcceleratorKeysEnabled = false;
                c.Settings.IsGeneralAutofillEnabled = false; c.Settings.IsPasswordAutosaveEnabled = false;
                c.PermissionRequested += (o, a) => { a.State = CoreWebView2PermissionState.Allow; };
                c.NewWindowRequested += (o, a) => { a.Handled = true; Massai.OpenExternal(a.Uri); };
                c.NavigationStarting += (o, a) =>
                {
                    string u = a.Uri ?? "";
                    if (u.StartsWith(Massai.ORIGIN) || u.StartsWith("about:") || u.StartsWith("data:") || u.StartsWith("blob:")) return;
                    a.Cancel = true; Massai.OpenExternal(u);
                };
                c.ContainsFullScreenElementChanged += (o, a) => SetFull(c.ContainsFullScreenElement);
                c.WindowCloseRequested += (o, a) => Close();
                c.DocumentTitleChanged += (o, a) => { Text = Massai.TITLE; };
                c.WebMessageReceived += (o, a) => OnMessage(a);
                wv.Source = new Uri(Massai.URL);
            }
            catch (Exception ex)
            {
                Massai.Msg("MASSAI VIDEO PLAYER imeshindwa kufungua dirisha lake, itafunguka kwenye kivinjari:\n" + ex.Message);
                Hide(); ShowInTaskbar = false; Massai.StartFallback();
            }
        };
        AllowDrop = false;
    }

    static string Cmd(string json)
    {
        int i = json.IndexOf("\"cmd\""); if (i < 0) return "";
        int a = json.IndexOf('"', json.IndexOf(':', i) + 1); int b = json.IndexOf('"', a + 1);
        return a < 0 || b < 0 ? "" : json.Substring(a + 1, b - a - 1);
    }

    void OnMessage(CoreWebView2WebMessageReceivedEventArgs a)
    {
        string m = null; try { m = a.TryGetWebMessageAsString(); } catch { }
        if (m == null) return;
        string cmd = Cmd(m); bool add = m.Contains("\"add\":true");
        switch (cmd)
        {
            case "ready": ready = true; if (pending.Count > 0) { List<string> l = pending; pending = new List<string>(); Open(l, false); } break;
            case "exit": Massai.Quit(); break;
            case "assoc": Massai.Associate(true); break;
            case "open":
                using (OpenFileDialog d = new OpenFileDialog { Multiselect = true, Title = "MASSAI VIDEO PLAYER - Chagua video / sauti / subtitle",
                    Filter = "Video na sauti|" + string.Join(";", Massai.MEDIA.Select(x => "*" + x)) + "|Subtitle|*.srt;*.vtt;*.ass;*.ssa;*.sub|Faili zote|*.*" })
                    if (d.ShowDialog(this) == DialogResult.OK) Open(d.FileNames.ToList(), add);
                break;
            case "folder":
                using (FolderBrowserDialog d = new FolderBrowserDialog { Description = "Chagua folda yenye video (folda zilizomo ndani zinachukuliwa pia)", ShowNewFolderButton = false })
                    if (d.ShowDialog(this) == DialogResult.OK) Open(new List<string> { d.SelectedPath }, add);
                break;
            case "drop":
                try
                {
                    List<string> l = new List<string>();
                    foreach (object o in a.AdditionalObjects) { CoreWebView2File f = o as CoreWebView2File; if (f != null && !string.IsNullOrEmpty(f.Path)) l.Add(f.Path); }
                    if (l.Count > 0) Open(l, false, "drop");
                }
                catch { }
                break;
        }
    }

    // turn files/folders into the list the player understands (folders are searched in the background)
    public void Open(List<string> paths, bool add, string cmd = "files")
    {
        if (!ready) { pending.AddRange(paths); return; }
        if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Maximized;
        Activate();
        bool hasDir = paths.Any(Directory.Exists);
        if (hasDir) Post("{\"cmd\":\"scan\",\"n\":0}");
        ThreadPool.QueueUserWorkItem(o =>
        {
            List<string> l = Massai.Expand(paths, n => Post("{\"cmd\":\"scan\",\"n\":" + n + "}"));
            if (hasDir) Post("{\"cmd\":\"scan\",\"done\":true}");
            Post("{\"cmd\":\"" + cmd + "\",\"add\":" + (add ? "true" : "false") + ",\"files\":" + Massai.FileJson(l) + "}");
        });
    }
    void Post(string json) { try { BeginInvoke((Action)(() => { try { wv.CoreWebView2.PostWebMessageAsString(json); } catch { } })); } catch { } }

    void SetFull(bool on)
    {
        if (on == full) return; full = on;
        if (on) { lastState = WindowState; lastBorder = FormBorderStyle; lastBounds = Bounds; FormBorderStyle = FormBorderStyle.None; WindowState = FormWindowState.Normal; Bounds = Screen.FromControl(this).Bounds; TopMost = true; }
        else { TopMost = false; FormBorderStyle = lastBorder; Bounds = lastBounds; WindowState = lastState; }
    }
    protected override void OnFormClosed(FormClosedEventArgs e) { FF.KillStream(); base.OnFormClosed(e); Application.Exit(); Environment.Exit(0); }
}
