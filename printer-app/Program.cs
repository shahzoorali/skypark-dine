// Skypark slip printer: a tray program for the POS computer. It asks
// app.skyparkcafe.in for "PAID ONLINE" slips and prints them on the printer
// chosen here. It only makes outgoing calls, so it needs no fixed address.
// Build with build.ps1 (the C# 5 compiler that ships with Windows).
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Printing;
using System.IO;
using System.Linq;
using System.Management;
using System.Net;
using System.Net.WebSockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: TargetFramework(".NETFramework,Version=v4.6.1")]
[assembly: AssemblyTitle("Skypark slip printer")]
[assembly: AssemblyProduct("Skypark slip printer")]
[assembly: AssemblyCompany("Skypark Cafe")]
[assembly: AssemblyVersion("1.0.0.0")]

namespace SkyparkPrinter
{
    using Map = Dictionary<string, object>;

    static class App
    {
        public const string VERSION = "1.0.0";
        public static string Dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SkyparkPrinter");
        public static string ToFile;   // testing: driver printing goes to this file
        public static bool Testing;    // --dir given: don't install or start with Windows
        public static string Installed { get { return Path.Combine(Dir, "SkyparkPrinter.exe"); } }

        [STAThread]
        static void Main(string[] args)
        {
            string server = null; bool hidden = false;
            for (int i = 0; i < args.Length; i++)
            {
                if (args[i] == "--hidden") hidden = true;
                else if (args[i] == "--server" && i + 1 < args.Length) server = args[++i];
                else if (args[i] == "--dir" && i + 1 < args.Length) { Dir = Path.GetFullPath(args[++i]); Testing = true; }
                else if (args[i] == "--to-file" && i + 1 < args.Length) ToFile = Path.GetFullPath(args[++i]);
            }
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
            string name = "SkyparkPrinter" + (Testing ? "." + (uint)Dir.ToLowerInvariant().GetHashCode() : "");
            bool mine;
            using (var show = new EventWaitHandle(false, EventResetMode.AutoReset, name + ".show"))
            using (var quit = new EventWaitHandle(false, EventResetMode.AutoReset, name + ".quit"))
            using (var one = new Mutex(false, name))
            {
                try { mine = one.WaitOne(0); } catch (AbandonedMutexException) { mine = true; }
                if (!mine)
                {
                    // Opened again: show the one running. A newly downloaded copy replaces it.
                    if (Testing || SamePath(Application.ExecutablePath, Installed)) { show.Set(); return; }
                    quit.Set();
                    try { mine = one.WaitOne(15000); } catch (AbandonedMutexException) { mine = true; }
                    if (!mine) { MessageBox.Show("The older version is still running. Close it from the icon near the clock, then open this again.", "Skypark slip printer"); return; }
                    quit.Reset();
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Directory.CreateDirectory(Dir);
                Settings.Load();
                if (server != null) { Settings.Server = server.TrimEnd('/'); Settings.Save(); }
                if (Settings.Token != null) Install();
                Application.Run(new Tray(hidden, show, quit));
                one.ReleaseMutex();
            }
        }

        static bool SamePath(string a, string b) { return string.Equals(Path.GetFullPath(a), Path.GetFullPath(b), StringComparison.OrdinalIgnoreCase); }

        /// Keeps a copy in the program's own folder, so clearing Downloads doesn't stop it, and starts that one with Windows.
        public static void Install()
        {
            if (Testing) return;
            try { if (!SamePath(Application.ExecutablePath, Installed)) File.Copy(Application.ExecutablePath, Installed, true); } catch (Exception e) { Log.Add("Could not copy the program: " + e.Message); }
            StartWithWindows(Settings.AutoStart);
        }

        public static void StartWithWindows(bool on)
        {
            if (Testing) return;
            try
            {
                using (var key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run"))
                {
                    if (on) key.SetValue("SkyparkPrinter", "\"" + (File.Exists(Installed) ? Installed : Application.ExecutablePath) + "\" --hidden");
                    else key.DeleteValue("SkyparkPrinter", false);
                }
            }
            catch (Exception e) { Log.Add("Could not set start with Windows: " + e.Message); }
        }
    }

    static class Log
    {
        static readonly object gate = new object();
        public static void Add(string text)
        {
            lock (gate)
            {
                try
                {
                    string file = Path.Combine(App.Dir, "log.txt");
                    if (File.Exists(file) && new FileInfo(file).Length > 500000) { File.Copy(file, file + ".old", true); File.Delete(file); }
                    File.AppendAllText(file, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss ") + text + "\r\n");
                }
                catch { }
            }
        }
    }

    static class Json
    {
        public static string Write(object o) { return new JavaScriptSerializer { MaxJsonLength = 4000000 }.Serialize(o); }
        public static Map Read(string s) { return new JavaScriptSerializer { MaxJsonLength = 4000000 }.Deserialize<Map>(s) ?? new Map(); }
        public static string Str(Map m, string key) { object v; return m != null && m.TryGetValue(key, out v) && v != null ? Convert.ToString(v) : ""; }
        public static bool Bool(Map m, string key) { object v; return m != null && m.TryGetValue(key, out v) && v is bool && (bool)v; }
        public static int Int(Map m, string key, int fallback) { int n; return int.TryParse(Str(m, key), out n) ? n : fallback; }
        public static IEnumerable<Map> List(Map m, string key)
        {
            object v;
            if (!m.TryGetValue(key, out v) || !(v is System.Collections.IEnumerable) || v is string) return new Map[0];
            return ((System.Collections.IEnumerable)v).OfType<Map>().ToList();
        }
    }

    static class Settings
    {
        public static string Server = "https://app.skyparkcafe.in";
        public static string Token;          // encrypted on disk for this Windows user
        public static string Printer = "";
        public static int Width = 48;        // characters: 48 on 80 mm, 32 on 58 mm
        public static bool Driver;           // print through the Windows driver instead of receipt commands
        public static bool AutoStart = true;
        static string FileName { get { return Path.Combine(App.Dir, "settings.json"); } }

        public static void Load()
        {
            try
            {
                if (!File.Exists(FileName)) return;
                var m = Json.Read(File.ReadAllText(FileName));
                if (Json.Str(m, "server") != "") Server = Json.Str(m, "server");
                Printer = Json.Str(m, "printer");
                Width = Json.Int(m, "width", 48) == 32 ? 32 : 48;
                Driver = Json.Bool(m, "driver");
                AutoStart = !m.ContainsKey("autoStart") || Json.Bool(m, "autoStart");
                string t = Json.Str(m, "token");
                if (t != "") Token = Encoding.UTF8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(t), null, DataProtectionScope.CurrentUser));
            }
            catch (Exception e) { Log.Add("Settings could not be read: " + e.Message); }
        }

        public static void Save()
        {
            var m = new Map();
            m["server"] = Server; m["printer"] = Printer; m["width"] = Width; m["driver"] = Driver; m["autoStart"] = AutoStart;
            m["token"] = Token == null ? "" : Convert.ToBase64String(ProtectedData.Protect(Encoding.UTF8.GetBytes(Token), null, DataProtectionScope.CurrentUser));
            string tmp = FileName + ".tmp";
            File.WriteAllText(tmp, Json.Write(m));
            if (File.Exists(FileName)) File.Replace(tmp, FileName, null); else File.Move(tmp, FileName);
        }
    }

    /// Which slips were started and finished, on disk, so a crash or lost connection never prints one twice unmarked.
    static class Journal
    {
        static readonly Dictionary<string, bool> seen = new Dictionary<string, bool>();
        static string FileName { get { return Path.Combine(App.Dir, "printed.txt"); } }
        public static void Load()
        {
            try
            {
                if (!File.Exists(FileName)) return;
                var lines = File.ReadAllLines(FileName);
                if (lines.Length > 2000) { lines = lines.Skip(lines.Length - 1000).ToArray(); File.WriteAllLines(FileName, lines); }
                foreach (string l in lines) if (l.Length > 2) seen[l.Substring(2)] = l[0] == 'D';
            }
            catch (Exception e) { Log.Add("Journal could not be read: " + e.Message); }
        }
        public static bool Done(string key) { bool d; return seen.TryGetValue(key, out d) && d; }
        public static bool Started(string key) { return seen.ContainsKey(key); }
        public static void Mark(string key, bool done)
        {
            seen[key] = done;
            using (var f = new FileStream(FileName, FileMode.Append, FileAccess.Write))
            {
                byte[] b = Encoding.UTF8.GetBytes((done ? "D " : "S ") + key + "\r\n");
                f.Write(b, 0, b.Length); f.Flush(true);
            }
        }
        /// Nothing reached the printer: a later try is not a duplicate.
        public static void Forget(string key)
        {
            seen.Remove(key);
            try { File.WriteAllLines(FileName, seen.Select(p => (p.Value ? "D " : "S ") + p.Key)); } catch { }
        }
    }

    /* ── Slip layout ── */

    class Row { public string Text = ""; public bool Center, Bold, Big; }

    static class Layout
    {
        /// Receipt printers speak plain ASCII.
        static string Clean(string s) { return new string(s.Replace("\u20b9", "Rs ").Select(c => c < 32 || c > 126 ? (char.IsWhiteSpace(c) ? ' ' : '?') : c).ToArray()); }

        public static List<Row> Rows(IEnumerable<Map> lines, int width)
        {
            var rows = new List<Row>();
            foreach (var l in lines)
            {
                bool bold = Json.Bool(l, "bold");
                if (l.ContainsKey("rule")) { rows.Add(new Row { Text = new string('-', width) }); continue; }
                if (l.ContainsKey("left"))
                {
                    string a = Clean(Json.Str(l, "left")), b = Clean(Json.Str(l, "right"));
                    if (a.Length + b.Length + 1 <= width) { rows.Add(new Row { Text = a + new string(' ', width - a.Length - b.Length) + b, Bold = bold }); continue; }
                    foreach (string w in Wrap(a, width)) rows.Add(new Row { Text = w, Bold = bold });
                    foreach (string w in Wrap(b, width)) rows.Add(new Row { Text = w.PadLeft(width), Bold = bold });
                    continue;
                }
                bool big = Json.Bool(l, "big");
                foreach (string w in Wrap(Clean(Json.Str(l, "text")), big ? width / 2 : width))
                    rows.Add(new Row { Text = w, Center = Json.Bool(l, "center"), Bold = bold, Big = big });
            }
            return rows;
        }

        static IEnumerable<string> Wrap(string s, int width)
        {
            string line = "";
            foreach (string word in s.Split(' '))
            {
                string w = word;
                if (line.Length > 0 && line.Length + 1 + w.Length > width) { yield return line; line = ""; }
                while (w.Length > width) { yield return w.Substring(0, width); w = w.Substring(width); }
                line = line.Length > 0 ? line + " " + w : w;
            }
            yield return line;
        }

        /// ESC/POS, understood by nearly all thermal receipt printers.
        public static byte[] EscPos(List<Row> rows)
        {
            var o = new MemoryStream();
            Action<byte[]> put = b => o.Write(b, 0, b.Length);
            put(new byte[] { 27, 64 }); // reset
            foreach (var r in rows)
            {
                put(new byte[] { 27, 97, (byte)(r.Center ? 1 : 0) });
                put(new byte[] { 27, 69, (byte)(r.Bold ? 1 : 0) });
                put(new byte[] { 29, 33, (byte)(r.Big ? 0x11 : 0) });
                put(Encoding.ASCII.GetBytes(r.Text + "\n"));
            }
            put(new byte[] { 27, 97, 0, 27, 69, 0, 29, 33, 0 });
            put(new byte[] { 27, 100, 3 });      // feed 3 lines
            put(new byte[] { 29, 86, 66, 0 });   // feed to the cutter and cut
            return o.ToArray();
        }
    }

    /* ── Printing through Windows ── */

    class PrinterInfo { public string Name; public string Label; public override string ToString() { return Label; } }

    static class Spool
    {
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        class DOCINFO { public string pDocName; public string pOutputFile; public string pDataType; }
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        struct JOB_INFO_1
        {
            public uint JobId; public IntPtr pPrinterName, pMachineName, pUserName, pDocument, pDatatype, pStatus;
            public uint Status, Priority, Position, TotalPages, PagesPrinted;
            public ushort Year, Month, DayOfWeek, Day, Hour, Minute, Second, Ms;
        }
        [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool OpenPrinter(string name, out IntPtr h, IntPtr defaults);
        [DllImport("winspool.drv", SetLastError = true)] static extern bool ClosePrinter(IntPtr h);
        [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)] static extern uint StartDocPrinter(IntPtr h, int level, [In] DOCINFO di);
        [DllImport("winspool.drv", SetLastError = true)] static extern bool EndDocPrinter(IntPtr h);
        [DllImport("winspool.drv", SetLastError = true)] static extern bool AbortPrinter(IntPtr h);
        [DllImport("winspool.drv", SetLastError = true)] static extern bool StartPagePrinter(IntPtr h);
        [DllImport("winspool.drv", SetLastError = true)] static extern bool EndPagePrinter(IntPtr h);
        [DllImport("winspool.drv", SetLastError = true)] static extern bool WritePrinter(IntPtr h, byte[] data, int len, out int written);
        [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool EnumJobs(IntPtr h, uint first, uint count, uint level, IntPtr buf, uint size, out uint needed, out uint returned);

        static Exception Win(string what) { return new Exception(what + ": " + new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error()).Message); }

        public static List<PrinterInfo> List()
        {
            var ports = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            try
            {
                using (var find = new ManagementObjectSearcher("SELECT Name, PortName FROM Win32_Printer"))
                    foreach (ManagementBaseObject p in find.Get()) ports[Convert.ToString(p["Name"])] = Convert.ToString(p["PortName"]);
            }
            catch { }
            string standard = new PrinterSettings().PrinterName;
            var list = new List<PrinterInfo>();
            foreach (string name in PrinterSettings.InstalledPrinters)
            {
                var about = new List<string>();
                string port;
                if (ports.TryGetValue(name, out port) && port != "") about.Add(port.StartsWith("USB", StringComparison.OrdinalIgnoreCase) ? "USB, " + port : port);
                if (name == standard) about.Add("Windows default");
                list.Add(new PrinterInfo { Name = name, Label = name + (about.Count > 0 ? "   (" + string.Join(", ", about.ToArray()) + ")" : "") });
            }
            return list.OrderBy(p => p.Label.Contains("(USB") ? 0 : 1).ThenBy(p => p.Name).ToList();
        }

        public static void Raw(string printer, string title, byte[] data)
        {
            IntPtr h;
            if (!OpenPrinter(printer, out h, IntPtr.Zero)) throw Win("Windows can't open the printer");
            try
            {
                if (StartDocPrinter(h, 1, new DOCINFO { pDocName = title, pDataType = "RAW" }) == 0) throw Win("The printer did not start");
                int n = 0;
                bool ok = StartPagePrinter(h) && WritePrinter(h, data, data.Length, out n) && n == data.Length && EndPagePrinter(h);
                if (!ok) { var e = Win("The printer did not take the slip"); AbortPrinter(h); throw e; }
                if (!EndDocPrinter(h)) throw Win("The printer did not finish");
            }
            finally { ClosePrinter(h); }
        }

        public static void ViaDriver(string printer, string title, List<Row> rows, int width)
        {
            using (var doc = new PrintDocument())
            {
                doc.PrinterSettings.PrinterName = printer;
                if (!doc.PrinterSettings.IsValid) throw new Exception("Windows no longer has this printer");
                if (App.ToFile != null) { doc.PrinterSettings.PrintToFile = true; doc.PrinterSettings.PrintFileName = App.ToFile; }
                doc.DocumentName = title;
                doc.PrintController = new StandardPrintController(); // no pop-up window
                doc.DefaultPageSettings.Margins = new Margins(0, 0, 0, 0);
                int at = 0;
                doc.PrintPage += (s, e) =>
                {
                    var g = e.Graphics; g.PageUnit = GraphicsUnit.Point;
                    var area = e.PageSettings.PrintableArea; // hundredths of an inch
                    float wide = Math.Min(area.Width, width == 32 ? 200 : 300) * 0.72f, high = area.Height * 0.72f, y = 2;
                    float size = wide / width / 0.55f; // Consolas is 0.55 em wide
                    using (var f = new StringFormat(StringFormat.GenericTypographic))
                    {
                        f.FormatFlags |= StringFormatFlags.MeasureTrailingSpaces | StringFormatFlags.NoWrap;
                        for (; at < rows.Count; at++)
                        {
                            var r = rows[at];
                            using (var font = new Font("Consolas", size * (r.Big ? 1.8f : 1f) * 0.98f, r.Bold ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Point))
                            {
                                float step = font.Size * 1.25f;
                                if (y + step > high && y > 2) { e.HasMorePages = true; return; }
                                float x = r.Center ? Math.Max(0, (wide - g.MeasureString(r.Text, font, PointF.Empty, f).Width) / 2) : 0;
                                g.DrawString(r.Text, font, Brushes.Black, x, y, f);
                                y += step;
                            }
                        }
                    }
                };
                doc.Print();
            }
        }

        /// Null once the slip has left Windows' print queue, else what is holding it.
        public static string StillQueued(string printer, string title)
        {
            IntPtr h;
            if (!OpenPrinter(printer, out h, IntPtr.Zero)) return null;
            IntPtr buf = IntPtr.Zero;
            try
            {
                uint need, count;
                EnumJobs(h, 0, 500, 1, IntPtr.Zero, 0, out need, out count);
                if (need == 0) return null;
                need += 4096; // a job may join in between
                buf = Marshal.AllocHGlobal((int)need);
                uint used;
                if (!EnumJobs(h, 0, 500, 1, buf, need, out used, out count)) return null;
                int size = Marshal.SizeOf(typeof(JOB_INFO_1));
                for (int i = 0; i < count; i++)
                {
                    var j = (JOB_INFO_1)Marshal.PtrToStructure(new IntPtr(buf.ToInt64() + i * size), typeof(JOB_INFO_1));
                    if (Marshal.PtrToStringUni(j.pDocument) != title) continue;
                    if ((j.Status & 0x1080) != 0) return null; // printed, but Windows keeps finished jobs
                    if ((j.Status & 0x40) != 0) return "The printer is out of paper";
                    if ((j.Status & 0x20) != 0) return "The printer is off or unplugged";
                    if ((j.Status & 0x1) != 0) return "Printing is paused in Windows";
                    return "Waiting in the Windows print queue. Check the printer is on and has paper";
                }
                return null;
            }
            finally { if (buf != IntPtr.Zero) Marshal.FreeHGlobal(buf); ClosePrinter(h); }
        }
    }

    /* ── Talking to the server ── */

    class Refused : Exception { public Refused(string m) : base(m) { } }

    static class Api
    {
        public static Map Post(string path, Map body, string token)
        {
            var r = (HttpWebRequest)WebRequest.Create(Settings.Server + path);
            r.Method = "POST"; r.ContentType = "application/json"; r.Timeout = 20000; r.ReadWriteTimeout = 20000; r.AllowAutoRedirect = false;
            r.UserAgent = "SkyparkPrinter/" + App.VERSION;
            if (token != null) r.Headers["Authorization"] = "Bearer " + token;
            byte[] data = Encoding.UTF8.GetBytes(Json.Write(body));
            r.ContentLength = data.Length;
            try
            {
                using (var s = r.GetRequestStream()) s.Write(data, 0, data.Length);
                using (var a = (HttpWebResponse)r.GetResponse())
                {
                    if ((int)a.StatusCode != 200) throw new Exception("The server answered " + (int)a.StatusCode);
                    return Json.Read(Text(a));
                }
            }
            catch (WebException e)
            {
                var a = e.Response as HttpWebResponse;
                if (a == null) throw new Exception("No connection to " + new Uri(Settings.Server).Host);
                using (a)
                {
                    string message = "The server answered " + (int)a.StatusCode, own = "";
                    try { own = Json.Str(Json.Read(Text(a)), "error"); } catch { }
                    // Only our own API's answer counts: a proxy or Wi-Fi login page must not disconnect the program.
                    if (own != "" && (a.StatusCode == HttpStatusCode.Unauthorized || a.StatusCode == HttpStatusCode.Forbidden)) throw new Refused(own);
                    throw new Exception(own != "" ? own : message);
                }
            }
        }
        static string Text(HttpWebResponse a) { using (var s = new StreamReader(a.GetResponseStream(), Encoding.UTF8)) return s.ReadToEnd(); }
    }

    class Worker
    {
        public volatile bool Connected; public volatile string Problem = "";
        public event Action Changed = delegate { };
        public event Action<string, bool> Said = delegate { };   // recent list; true = needs attention
        readonly AutoResetEvent wake = new AutoResetEvent(false);
        readonly List<Map> results = new List<Map>();
        class Held { public string Id, Printer, Title, Label; public int Rev; }
        readonly List<Held> held = new List<Held>();
        Thread thread; volatile bool stop;
        Task socket; DateTime socketTried; CancellationTokenSource socketStop = new CancellationTokenSource();

        public void Start() { Journal.Load(); thread = new Thread(Loop) { IsBackground = true }; thread.Start(); }
        public void Wake() { wake.Set(); }
        /// Lets a slip being printed finish.
        public void Stop() { stop = true; socketStop.Cancel(); wake.Set(); if (thread != null) thread.Join(8000); }

        void Loop()
        {
            while (!stop)
            {
                int wait = 10; bool again = false;
                string token = Settings.Token;
                if (token == null) { Set(false, ""); wake.WaitOne(1000); continue; }
                try
                {
                    CheckHeld();
                    var send = results.ToList();
                    var body = new Map(); body["printer"] = Settings.Printer; body["version"] = App.VERSION; body["done"] = send;
                    var got = Api.Post("/api/printer/sync", body, token);
                    results.RemoveRange(0, send.Count);
                    Set(true, "");
                    foreach (var job in Json.List(got, "jobs")) { if (stop) break; Print(job); again = true; }
                    object live;
                    if (got.TryGetValue("live", out live) && live is Map) Listen((Map)live);
                    wait = Math.Max(5, Math.Min(120, Json.Int(got, "every", 30)));
                    if (held.Count > 0) wait = 5;
                }
                catch (Refused e)
                {
                    // Disconnected in admin, unless a new code was typed meanwhile.
                    if (Settings.Token == token) { Settings.Token = null; Settings.Save(); }
                    Log.Add("Disconnected: " + e.Message);
                    Set(false, e.Message);
                    Said("Disconnected from Skypark. Enter a new code.", true);
                }
                catch (Exception e) { if (Problem != e.Message) Log.Add(e.Message); Set(false, e.Message); }
                if (!again && !stop) wake.WaitOne(wait * 1000);
            }
        }

        void Set(bool connected, string problem)
        {
            bool changed = Connected != connected || Problem != problem;
            Connected = connected; Problem = problem;
            if (changed) Changed();
        }

        void Result(string id, int rev, bool ok, bool queued, string note)
        {
            var r = new Map(); r["id"] = id; r["rev"] = rev; r["ok"] = ok; r["queued"] = queued; r["note"] = note;
            results.Add(r);
        }

        void Print(Map job)
        {
            string id = Json.Str(job, "id"); int rev = Json.Int(job, "rev", 1);
            string key = id + "#" + rev, printer = Settings.Printer, title = "Skypark slip " + key;
            string label = Json.Str(job, "table") != "" ? "Table " + Json.Str(job, "table") + (Json.Str(job, "kind") == "settle" ? ", settle by hand" : ", paid online") : "Test slip";
            if (held.Any(x => x.Title == title)) { Result(id, rev, false, true, "Waiting in the Windows print queue"); return; }
            if (Journal.Done(key)) { Result(id, rev, true, false, ""); return; }
            var lines = Json.List(job, "lines").ToList();
            if (Journal.Started(key))
            {
                var warn = new Map(); warn["text"] = "POSSIBLE DUPLICATE. CHECK FOR AN EARLIER SLIP."; warn["center"] = true; warn["bold"] = true;
                lines.Insert(0, warn);
            }
            try
            {
                Journal.Mark(key, false);
                Send(printer, title, lines, Settings.Width, Settings.Driver);
                Journal.Mark(key, true);
                string stuck = Settle(printer, title);
                if (stuck != null)
                {
                    held.Add(new Held { Id = id, Rev = rev, Printer = printer, Title = title, Label = label });
                    Result(id, rev, false, true, stuck);
                    Log.Add(label + ": " + stuck); Said(label + ": " + stuck, true);
                    return;
                }
                Result(id, rev, true, false, "");
                Log.Add("Printed " + label + " (" + key + ")"); Said(label + ": printed", false);
            }
            catch (Exception e)
            {
                Journal.Forget(key);
                Result(id, rev, false, false, e.Message);
                Log.Add(label + " failed: " + e.Message); Said(label + ": NOT printed. " + e.Message, true);
            }
        }

        /// Slips Windows was holding: tell the server once they have printed.
        void CheckHeld()
        {
            foreach (var h in held.ToList())
            {
                if (Spool.StillQueued(h.Printer, h.Title) != null) continue;
                held.Remove(h); Result(h.Id, h.Rev, true, false, "");
                Log.Add("Printed " + h.Label + " (after waiting)"); Said(h.Label + ": printed", false);
            }
        }

        public static void Send(string printer, string title, IEnumerable<Map> lines, int width, bool driver)
        {
            if (printer == "") throw new Exception("No printer is chosen");
            var rows = Layout.Rows(lines, width);
            if (driver) Spool.ViaDriver(printer, title, rows, width); else Spool.Raw(printer, title, Layout.EscPos(rows));
        }

        /// Gives the printer a few seconds to take the slip.
        public static string Settle(string printer, string title)
        {
            string stuck = null;
            for (int i = 0; i < 16; i++) { stuck = Spool.StillQueued(printer, title); if (stuck == null) return null; Thread.Sleep(500); }
            return stuck;
        }

        /* Live "check now" notices (AWS AppSync Events). Without them the 30 s check still finds every slip. */

        void Listen(Map live)
        {
            if (socket != null && !socket.IsCompleted) return;
            if ((DateTime.UtcNow - socketTried).TotalSeconds < 25) return;
            socketTried = DateTime.UtcNow;
            socket = Task.Run(() => Hear(live, socketStop.Token));
        }

        async Task Hear(Map live, CancellationToken stopping)
        {
            try
            {
                using (var ws = new ClientWebSocket())
                using (var idle = CancellationTokenSource.CreateLinkedTokenSource(stopping))
                {
                    var auth = new Map(); auth["host"] = Json.Str(live, "host"); auth["x-api-key"] = Json.Str(live, "key");
                    ws.Options.AddSubProtocol("aws-appsync-event-ws");
                    ws.Options.AddSubProtocol("header-" + Convert.ToBase64String(Encoding.UTF8.GetBytes(Json.Write(auth))).Replace('+', '-').Replace('/', '_').TrimEnd('='));
                    idle.CancelAfter(20000);
                    await ws.ConnectAsync(new Uri(Json.Str(live, "url")), idle.Token);
                    await Say(ws, "{\"type\":\"connection_init\"}", idle.Token);
                    var buf = new byte[8192]; var all = new MemoryStream();
                    while (ws.State == WebSocketState.Open)
                    {
                        var got = await ws.ReceiveAsync(new ArraySegment<byte>(buf), idle.Token);
                        if (got.MessageType == WebSocketMessageType.Close) break;
                        all.Write(buf, 0, got.Count);
                        if (!got.EndOfMessage) continue;
                        var m = Json.Read(Encoding.UTF8.GetString(all.ToArray())); all.SetLength(0);
                        idle.CancelAfter(330000); // a keep-alive comes every minute
                        string type = Json.Str(m, "type");
                        if (type == "connection_ack")
                        {
                            var sub = new Map(); sub["type"] = "subscribe"; sub["id"] = Guid.NewGuid().ToString("N"); sub["channel"] = Json.Str(live, "channel"); sub["authorization"] = auth;
                            await Say(ws, Json.Write(sub), idle.Token);
                        }
                        else if (type == "subscribe_success") { Log.Add("Live connection open"); wake.Set(); }
                        else if (type == "data") wake.Set();
                        else if (type.EndsWith("error")) { Log.Add("Live connection refused"); break; }
                    }
                }
            }
            catch (Exception e) { if (!stopping.IsCancellationRequested) Log.Add("Live connection closed: " + e.Message); }
        }

        static Task Say(ClientWebSocket ws, string text, CancellationToken t) { return ws.SendAsync(new ArraySegment<byte>(Encoding.UTF8.GetBytes(text)), WebSocketMessageType.Text, true, t); }
    }

    /* ── Window and tray icon ── */

    class Tray : ApplicationContext
    {
        readonly Worker worker = new Worker();
        readonly NotifyIcon icon = new NotifyIcon();
        readonly MainForm form;
        bool toldHidden;

        public Tray(bool hidden, EventWaitHandle show, EventWaitHandle quit)
        {
            form = new MainForm(worker);
            var handle = form.Handle; // made now, so other threads can reach the window
            GC.KeepAlive(handle);
            var menu = new ContextMenuStrip();
            menu.Items.Add("Open", null, (s, e) => Open());
            menu.Items.Add("Exit", null, (s, e) =>
            {
                if (MessageBox.Show("Paid online slips will not print until this is opened again. Exit?", "Skypark slip printer", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) == DialogResult.Yes) Quit();
            });
            icon.ContextMenuStrip = menu; icon.Visible = true;
            icon.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) Open(); };
            icon.BalloonTipClicked += (s, e) => Open();
            form.FormClosing += (s, e) =>
            {
                if (e.CloseReason != CloseReason.UserClosing) return;
                e.Cancel = true; form.Hide();
                if (!toldHidden) { toldHidden = true; icon.ShowBalloonTip(5000, "Still running", "Slips keep printing. Click this icon to open the window.", ToolTipIcon.Info); }
            };
            worker.Changed += () => form.BeginInvoke((Action)(() => { Paint(); form.ShowState(); }));
            worker.Said += (text, bad) => form.BeginInvoke((Action)(() => { form.AddRecent(text); if (bad) icon.ShowBalloonTip(15000, "Slip printer", text, ToolTipIcon.Warning); }));
            Paint();
            worker.Start();
            var signals = new Thread(() => { while (true) { int n = WaitHandle.WaitAny(new WaitHandle[] { show, quit }); int k = n; form.BeginInvoke((Action)(() => { if (k == 0) Open(); else Quit(); })); if (n == 1) return; } }) { IsBackground = true };
            signals.Start();
            if (!hidden || Settings.Token == null || Settings.Printer == "") Open();
        }

        void Open() { form.Show(); if (form.WindowState == FormWindowState.Minimized) form.WindowState = FormWindowState.Normal; form.Activate(); }
        void Quit() { icon.Visible = false; worker.Stop(); ExitThread(); }

        [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr h);
        void Paint()
        {
            bool ready = worker.Connected && Settings.Printer != "";
            using (var b = new Bitmap(32, 32))
            {
                using (var g = Graphics.FromImage(b))
                using (var fill = new SolidBrush(ready ? Color.FromArgb(34, 160, 80) : Color.FromArgb(210, 50, 40)))
                {
                    g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
                    g.FillEllipse(fill, 0, 0, 31, 31);
                    g.FillRectangle(Brushes.White, 10, 6, 12, 20);
                    using (var p = new Pen(fill.Color, 2)) { g.DrawLine(p, 12, 12, 20, 12); g.DrawLine(p, 12, 17, 20, 17); }
                }
                IntPtr h = b.GetHicon();
                var old = icon.Icon;
                using (var t = Icon.FromHandle(h)) icon.Icon = (Icon)t.Clone();
                DestroyIcon(h);
                if (old != null) old.Dispose();
            }
            icon.Text = ready ? "Skypark slip printer: ready" : "Skypark slip printer: not ready";
        }
    }

    class MainForm : Form
    {
        readonly Worker worker;
        readonly Label state = new Label(), help = new Label();
        readonly GroupBox connect = new GroupBox { Text = "Connect to Skypark" }, printing = new GroupBox { Text = "Billing counter printer" };
        readonly TextBox code = new TextBox { MaxLength = 12 };
        readonly Button go = new Button { Text = "Connect" }, test = new Button { Text = "Test print" }, again = new Button { Text = "Refresh list" };
        readonly ComboBox printers = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList }, width = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList }, method = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList };
        readonly CheckBox auto = new CheckBox { Text = "Start with Windows", AutoSize = true };
        readonly ListBox recent = new ListBox { IntegralHeight = false, HorizontalScrollbar = true };
        bool filling;

        public MainForm(Worker w)
        {
            worker = w;
            Text = "Skypark slip printer " + App.VERSION;
            Font = new Font("Segoe UI", 10f);
            AutoScaleDimensions = new SizeF(96, 96); AutoScaleMode = AutoScaleMode.Dpi;
            FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false; StartPosition = FormStartPosition.CenterScreen;
            ClientSize = new Size(500, 560);
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            Put(this, state, 16, 14, 468, 26); state.Font = new Font("Segoe UI", 12f, FontStyle.Bold);
            Put(this, help, 16, 42, 468, 40); help.ForeColor = Color.FromArgb(80, 80, 80);

            Put(this, connect, 16, 88, 468, 78);
            Put(connect, new Label { Text = "Code from admin" }, 12, 33, 130, 24);
            Put(connect, code, 144, 30, 180, 28); Put(connect, go, 336, 28, 118, 32);

            Put(this, printing, 16, 174, 468, 186);
            Put(printing, new Label { Text = "Printer" }, 12, 33, 110, 24); Put(printing, printers, 124, 30, 330, 28);
            Put(printing, new Label { Text = "Paper width" }, 12, 69, 110, 24); Put(printing, width, 124, 66, 330, 28);
            Put(printing, new Label { Text = "Print using" }, 12, 105, 110, 24); Put(printing, method, 124, 102, 330, 28);
            Put(printing, test, 124, 140, 130, 34); Put(printing, again, 264, 140, 130, 34);

            Put(this, new Label { Text = "Recent" }, 16, 370, 200, 22);
            Put(this, recent, 16, 394, 468, 118);
            Put(this, auto, 16, 522, 300, 26);

            width.Items.AddRange(new object[] { "80 mm (wide)", "58 mm (narrow)" });
            method.Items.AddRange(new object[] { "Receipt printer commands (usual)", "Windows driver (if the test looks wrong)" });
            FillPrinters();
            filling = true;
            width.SelectedIndex = Settings.Width == 32 ? 1 : 0; method.SelectedIndex = Settings.Driver ? 1 : 0; auto.Checked = Settings.AutoStart;
            filling = false;

            printers.SelectedIndexChanged += Keep; width.SelectedIndexChanged += Keep; method.SelectedIndexChanged += Keep; auto.CheckedChanged += Keep;
            again.Click += (s, e) => { FillPrinters(); ShowState(); };
            test.Click += (s, e) => Test();
            go.Click += (s, e) => Pair();
            code.KeyDown += (s, e) => { if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; Pair(); } };
            ShowState();
        }

        static void Put(Control into, Control c, int x, int y, int w, int h) { c.SetBounds(x, y, w, h); into.Controls.Add(c); }

        void FillPrinters()
        {
            filling = true;
            printers.Items.Clear();
            try { foreach (var p in Spool.List()) printers.Items.Add(p); } catch (Exception e) { Log.Add("Printer list: " + e.Message); }
            var chosen = printers.Items.Cast<PrinterInfo>().FirstOrDefault(p => p.Name == Settings.Printer);
            if (chosen == null && Settings.Printer != "") { chosen = new PrinterInfo { Name = Settings.Printer, Label = Settings.Printer + "   (missing from Windows)" }; printers.Items.Add(chosen); }
            printers.SelectedItem = chosen;
            printers.DropDownWidth = 440;
            filling = false;
        }

        void Keep(object sender, EventArgs e)
        {
            if (filling) return;
            var p = printers.SelectedItem as PrinterInfo;
            Settings.Printer = p == null ? "" : p.Name;
            Settings.Width = width.SelectedIndex == 1 ? 32 : 48;
            Settings.Driver = method.SelectedIndex == 1;
            Settings.AutoStart = auto.Checked;
            Settings.Save();
            if (sender == auto) App.StartWithWindows(auto.Checked);
            worker.Wake(); ShowState();
        }

        public void ShowState()
        {
            bool paired = Settings.Token != null;
            code.Enabled = go.Enabled = !paired;
            connect.Text = paired ? "Connected to Skypark" : "Connect to Skypark";
            string title, text; Color color = Color.FromArgb(190, 40, 30);
            if (!paired) { title = "Not connected yet"; text = worker.Problem != "" ? worker.Problem : "In Skypark admin, open Slip printer, press Make a code, and type it here."; }
            else if (Settings.Printer == "") { title = "Choose a printer"; text = "Pick the billing counter printer, then press Test print."; }
            else if (!worker.Connected) { title = worker.Problem == "" ? "Connecting..." : "No connection"; text = (worker.Problem == "" ? "" : worker.Problem + ". ") + "Slips waiting will print when it is back."; }
            else { title = "Ready"; text = "A slip prints here when a guest pays in the app. You can close this window."; color = Color.FromArgb(20, 130, 60); }
            state.Text = title; state.ForeColor = color; help.Text = text;
            test.Enabled = Settings.Printer != "";
        }

        public void AddRecent(string text)
        {
            recent.Items.Insert(0, DateTime.Now.ToString("h:mm tt  ") + text);
            while (recent.Items.Count > 50) recent.Items.RemoveAt(50);
        }

        async void Pair()
        {
            string typed = new string(code.Text.Where(char.IsDigit).ToArray());
            if (typed.Length != 8) { help.Text = "The code has 8 digits."; return; }
            go.Enabled = false; help.Text = "Connecting...";
            string wrong = null;
            try
            {
                var body = new Map(); body["code"] = typed; body["pc"] = Environment.MachineName; body["version"] = App.VERSION;
                var got = await Task.Run(() => Api.Post("/api/printer/pair", body, null));
                string token = Json.Str(got, "token");
                if (token == "") throw new Exception("The server gave no answer. Try again");
                Settings.Token = token; Settings.Save(); App.Install();
                worker.Problem = ""; code.Text = ""; worker.Wake();
            }
            catch (Exception e) { wrong = e.Message; }
            ShowState();
            if (wrong != null) help.Text = wrong;
        }

        async void Test()
        {
            string printer = Settings.Printer; int wide = Settings.Width; bool driver = Settings.Driver;
            test.Enabled = false;
            Func<string, bool, bool, Map> line = (t, bold, big) => { var m = new Map(); m["text"] = t; m["center"] = true; m["bold"] = bold; m["big"] = big; return m; };
            Func<string, string, Map> pair = (l, r) => { var m = new Map(); m["left"] = l; m["right"] = r; return m; };
            var rule = new Map(); rule["rule"] = true;
            var lines = new List<Map> { line("SKYPARK CAFE", true, false), line("TEST SLIP", true, true), rule, pair("Left edge", "Right edge"), pair("Printed at", DateTime.Now.ToString("d MMM yyyy, h:mm tt")), rule, line("The line above should fill the paper on one row.", false, false), line("Nothing was paid.", false, false) };
            string title = "Skypark test " + DateTime.Now.Ticks, said;
            try
            {
                string stuck = await Task.Run(() => { Worker.Send(printer, title, lines, wide, driver); return Worker.Settle(printer, title); });
                said = stuck == null ? "Test slip sent to " + printer : "Test slip: " + stuck;
            }
            catch (Exception e) { said = "Test slip NOT printed. " + e.Message; }
            Log.Add(said); AddRecent(said);
            ShowState();
        }
    }
}
