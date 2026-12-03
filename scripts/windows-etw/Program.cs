using System.Diagnostics;
using System.Globalization;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Diagnostics.Tracing;
using Microsoft.Diagnostics.Tracing.Session;

var request = JsonSerializer.Deserialize<Request>(File.ReadAllText(args[0]),
    new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
var root = Path.GetFullPath(request.Workspace);
var output = Path.GetFullPath(request.Output);
if (!output.StartsWith(Path.Combine(root, ".workbuddy") + Path.DirectorySeparatorChar)) throw new Exception("Unexpected output");
if (request.Pids.Length == 0 || request.Pids.Any(pid => pid <= 0)) throw new Exception("No owned processes");
var sessionName = "NdsWs-" + Guid.NewGuid().ToString("N");
var allow = request.Pids.ToHashSet();
var owners = new Dictionary<string, int>();
var rows = new Queue<object>();
var schemas = new Dictionary<string, string[]>();
long observed = 0, selected = 0, filtered = 0, decodeErrors = 0, discarded = 0, trafficSkipped = 0;
int lost = 0;
bool stopped = false;
bool tailDrained = false;
string? failure = null;
var providers = new[] {
    (Name:"Microsoft-Windows-Winsock-AFD", Id:new Guid("E53C6823-7BB8-44BB-90DC-3F86090D48A6"), Keywords:0xeUL),
    (Name:"Microsoft-Windows-TCPIP", Id:new Guid("2F07E2EE-15DB-40F1-90EF-9D7BA282188A"), Keywords:0x40040028fUL)
};
TraceEventSession? session = null;
Task? processing = null;
var startedAt = DateTimeOffset.UtcNow;
try
{
    if (TraceEventSession.IsElevated() != true) throw new Exception("Administrator token required");
    session = new TraceEventSession(sessionName, null);
    session.StopOnDispose = true;
    session.Source.Dynamic.All += ev =>
    {
        Interlocked.Increment(ref observed);
        int owner = allow.Contains(ev.ProcessID) ? ev.ProcessID : 0;
        string via = owner > 0 ? "header-pid" : "none";
        int declaredPid = 0;
        foreach (var field in new[] { "UserModePid", "Pid", "ProcessId", "ProcessID", "OwningPid" })
        {
            if (!ev.PayloadNames.Contains(field)) continue;
            try { declaredPid = checked((int)Convert.ToInt64(ev.PayloadByName(field), CultureInfo.InvariantCulture)); } catch { }
            if (declaredPid > 0) break;
        }
        if (declaredPid > 0) { owner = allow.Contains(declaredPid) ? declaredPid : 0; via = "payload-pid"; }
        if (owner == 0 && declaredPid == 0 && ev.ProcessID <= 4)
        {
            foreach (var field in new[] { "Process", "Endpoint", "Tcb", "Listener", "OriginalListener", "RedirectedListener" })
            {
                if (!ev.PayloadNames.Contains(field)) continue;
                var key = (field.EndsWith("Listener") ? "Listener" : field) + ":" + Convert.ToString(ev.PayloadByName(field), CultureInfo.InvariantCulture);
                if (owners.TryGetValue(key, out owner)) { via = "owned-object"; break; }
            }
        }
        if (owner == 0)
        {
            if (declaredPid > 0 || ev.ProcessID > 4)
            {
                // A kernel address can be reassigned to a process outside this run.
                foreach (var field in new[] { "Process", "Endpoint", "Tcb", "Listener", "OriginalListener", "RedirectedListener" })
                {
                    if (!ev.PayloadNames.Contains(field)) continue;
                    var key = (field.EndsWith("Listener") ? "Listener" : field) + ":" + Convert.ToString(ev.PayloadByName(field), CultureInfo.InvariantCulture);
                    owners.Remove(key);
                }
            }
            Interlocked.Increment(ref filtered);
            return;
        }
        try
        {
            foreach (var field in new[] { "Process", "Endpoint", "Tcb", "Listener", "OriginalListener", "RedirectedListener" })
            {
                if (!ev.PayloadNames.Contains(field)) continue;
                var value = Convert.ToString(ev.PayloadByName(field), CultureInfo.InvariantCulture);
                if (value != "0" && !string.IsNullOrEmpty(value)) owners[(field.EndsWith("Listener") ? "Listener" : field) + ":" + value] = owner;
            }
            if (owners.Count > 50000) owners.Clear();
            if (ev.EventName.StartsWith("AfdSend/") || ev.EventName.StartsWith("AfdReceive/") ||
               !Regex.IsMatch(ev.EventName, "Create|Bind|Listen|Connect|Close|Cleanup|Accept|Tcb.*Timer|StateChange|Port|Fail|Drop|Retrans|Reset|Shutdown|Abort", RegexOptions.IgnoreCase))
            {
                trafficSkipped++; return;
            }
            var fields = new Dictionary<string, object>();
            foreach (var name in ev.PayloadNames)
            {
                if (!Regex.IsMatch(name, "status|error|state|result|local|remote|addr|port|pid|process|endpoint|tcb|conn|request|length|size|flags|reason|enterexit|handle|timer|listen|backlog|codepath|redirect|success", RegexOptions.IgnoreCase)) continue;
                var value = ev.PayloadByName(name);
                if (value == null) continue;
                if (value is byte[] address && Regex.IsMatch(name, "(?:address|sockaddr)$", RegexOptions.IgnoreCase))
                {
                    var family = address.Length >= 2 ? BitConverter.ToUInt16(address, 0) : 0;
                    IPAddress? ip = family == 2 && address.Length >= 8 ? new IPAddress(address[4..8]) : family == 23 && address.Length >= 24 ? new IPAddress(address[8..24]) : null;
                    fields[name + "Length"] = address.Length;
                    if (ip != null) { fields[name + "Loopback"] = IPAddress.IsLoopback(ip); if (IPAddress.IsLoopback(ip)) { fields[name + "Ip"] = ip.ToString(); fields[name + "Port"] = (address[2] << 8) | address[3]; } }
                }
                else if (Regex.IsMatch(name, "endpoint|tcb|conn.*id|^request$|handle|^process$|PortAcquirer|ProcessStartKey|Listener", RegexOptions.IgnoreCase))
                {
                    fields[name + "Hash"] = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(sessionName + Convert.ToString(value, CultureInfo.InvariantCulture))))[..16];
                }
                else if (value is byte or ushort or uint or ulong or sbyte or short or int or long or bool)
                {
                    fields[name] = value;
                }
                else if (value is string text && (text == "127.0.0.1" || text == "::1" || Regex.IsMatch(text, "^(?:0x[0-9a-fA-F]+|[0-9]+)$")))
                {
                    fields[name] = text;
                }
                else if (value is Array array) fields[name + "Length"] = array.Length;
                if (name == "Reason")
                {
                    var label = ev.PayloadStringByName(name, CultureInfo.InvariantCulture);
                    if (label != null && Regex.IsMatch(label, "^[A-Za-z0-9 _().,:=/-]{1,180}$"))
                        fields["ReasonName"] = label;
                }
            }
            var key = ev.ProviderName + ":" + (int)ev.ID + ":" + (int)ev.Opcode;
            lock (rows)
            {
                if (schemas.Count < 256) schemas.TryAdd(key, ev.PayloadNames);
                selected++;
                rows.Enqueue(new
                {
                    time = ev.TimeStamp.ToUniversalTime().ToString("O"),
                    relativeMs = ev.TimeStampRelativeMSec,
                    pid = owner,
                    headerPid = ev.ProcessID,
                    selectedVia = via,
                    tid = ev.ThreadID,
                    provider = ev.ProviderName,
                    id = (int)ev.ID,
                    opcode = (int)ev.Opcode,
                    name = ev.EventName,
                    fields
                });
                if (rows.Count > 20000) { rows.Dequeue(); discarded++; }
            }
        }
        catch { Interlocked.Increment(ref decodeErrors); }
    };
    foreach (var provider in providers) session.EnableProvider(provider.Id, TraceEventLevel.Verbose, provider.Keywords);
    processing = Task.Run(() => session.Source.Process());
    await Task.Delay(300);
    File.WriteAllText(Path.Combine(output, "etw-ready.json"), JsonSerializer.Serialize(new { sessionName, pids = request.Pids, ready = true, providers = providers.Select(p => new { p.Name, p.Keywords }) }));
    Console.WriteLine("ETW ready for owned process IDs");
    var deadline = DateTime.UtcNow.AddSeconds(180);
    while (!File.Exists(Path.Combine(output, "etw-stop")) && DateTime.UtcNow < deadline)
    {
        if (processing.IsCompleted) { await processing; throw new Exception("Consumer exited before stop"); }
        try { if (Process.GetProcessById(request.ParentPid).HasExited) break; } catch { break; }
        await Task.Delay(100);
    }
    session.Flush();
    await Task.Delay(500);
    lost = session.EventsLost;
}
catch (Exception error)
{
    failure = error.GetType().Name + ": " + error.Message;
    File.WriteAllText(Path.Combine(output, "etw-start-error.json"), JsonSerializer.Serialize(new { failure, sessionName }));
}
finally
{
    if (session != null)
    {
        try { session.Stop(); stopped = true; } catch { }
    }
    if (processing != null)
    {
        try { await processing.WaitAsync(TimeSpan.FromSeconds(10)); tailDrained = true; } catch { failure ??= "Consumer did not drain"; }
    }
    session?.Dispose();
    object[] saved;
    lock (rows) saved = rows.ToArray();
    var result = new
    {
        version = "1.0",
        startedAt,
        finishedAt = DateTimeOffset.UtcNow,
        sessionName,
        allowedPids = request.Pids,
        filter = "Consumer-side owned PID allowlist; unrelated events discarded in memory",
        rawEtlRetained = false,
        observed,
        selected,
        filtered,
        trafficSkipped,
        decodeErrors,
        discarded,
        lost,
        stopped,
        tailDrained,
        failure,
        schemas,
        events = saved
    };
    File.WriteAllText(Path.Combine(output, "etw-result.json"), JsonSerializer.Serialize(result, new JsonSerializerOptions { WriteIndented = true }));
}
return failure == null ? 0 : 1;

sealed class Request
{
    public string Workspace { get; set; } = "";
    public string Output { get; set; } = "";
    public int ParentPid { get; set; }
    public int[] Pids { get; set; } = [];
}
