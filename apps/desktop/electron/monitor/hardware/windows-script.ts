/**
 * The hardware reader for Windows. It only reads, and it needs no admin rights.
 *
 * The text is fixed. Two values reach it, both through the environment: the process to follow, and whether to leave
 * out the part that compiles code. Every part may fail alone and then leaves nothing in the output.
 *
 * Windows tells graphics cards apart by a number. The script uses it to join its sources and sends a plain
 * 0, 1, 2 instead, so nothing that identifies the computer leaves it.
 *
 * Windows PowerShell 5.1 compiles the C# part with an old compiler: only C# 5 works.
 */

/** Asks the graphics system and the kernel for what the device list does not say. */
const NATIVE = String.raw`
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

namespace Deskmood {
  public class Card {
    public string Key;
    public string Name;
    public long Flags = -1;
    public long Memory = -1;
    public int Integrated = -1;
    public long Temperature = -1;
    public long Fan = -1;
    public long MaxFan = -1;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct Luid { public uint Low; public int High; }

  [ComImport, Guid("78ee5945-c36e-4b13-a669-005dd11c0f06"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAdapterFactory {
    [PreserveSig] int CreateAdapterList(uint count, IntPtr attributes, ref Guid id, out IntPtr list);
    [PreserveSig] int GetAdapterByLuid(ref Luid luid, ref Guid id, [MarshalAs(UnmanagedType.Interface)] out IAdapter adapter);
  }

  [ComImport, Guid("f0db4c7f-fe5a-42a2-bd62-f2a6cf6fc83e"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAdapter {
    [PreserveSig] byte IsValid();
    [PreserveSig] byte IsAttributeSupported(ref Guid attribute);
    [PreserveSig] byte IsPropertySupported(uint property);
    [PreserveSig] int GetProperty(uint property, UIntPtr size, out byte value);
  }

  public static class Hardware {
    [StructLayout(LayoutKind.Sequential)]
    public struct AdapterInfo { public uint Handle; public Luid Id; public uint Sources; public int Present; }
    [StructLayout(LayoutKind.Sequential)]
    public struct Adapters { public uint Count; public IntPtr List; }
    [StructLayout(LayoutKind.Sequential)]
    public struct Question { public uint Handle; public int Type; public IntPtr Data; public uint Size; }
    [StructLayout(LayoutKind.Sequential)]
    public struct Closing { public uint Handle; }

    [DllImport("gdi32.dll")] static extern int D3DKMTEnumAdapters2(ref Adapters adapters);
    [DllImport("gdi32.dll")] static extern int D3DKMTQueryAdapterInfo(ref Question question);
    [DllImport("gdi32.dll")] static extern int D3DKMTCloseAdapter(ref Closing closing);
    [DllImport("dxcore.dll")] static extern int DXCoreCreateAdapterFactory(ref Guid id, [MarshalAs(UnmanagedType.Interface)] out IAdapterFactory factory);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool GetLogicalProcessorInformationEx(int relation, IntPtr buffer, ref uint length);

    static readonly Dictionary<string, int> known = new Dictionary<string, int>();

    static byte[] Ask(uint handle, int type, int size) {
      IntPtr buffer = Marshal.AllocHGlobal(size);
      try {
        byte[] data = new byte[size];
        Marshal.Copy(data, 0, buffer, size);
        Question question = new Question();
        question.Handle = handle;
        question.Type = type;
        question.Data = buffer;
        question.Size = (uint)size;
        if (D3DKMTQueryAdapterInfo(ref question) != 0) return null;
        Marshal.Copy(buffer, data, 0, size);
        return data;
      } finally {
        Marshal.FreeHGlobal(buffer);
      }
    }

    static string AskText(uint handle, int type, int size) {
      byte[] data = Ask(handle, type, size);
      if (data == null) return "";
      string text = Encoding.Unicode.GetString(data, 0, Math.Min(size, 8192));
      int end = text.IndexOf('\0');
      return (end < 0 ? text : text.Substring(0, end)).Trim();
    }

    static int AskIntegrated(Luid id) {
      try {
        Guid factoryId = typeof(IAdapterFactory).GUID;
        Guid adapterId = typeof(IAdapter).GUID;
        IAdapterFactory factory;
        IAdapter adapter;
        byte value;
        if (DXCoreCreateAdapterFactory(ref factoryId, out factory) != 0 || factory == null) return -1;
        if (factory.GetAdapterByLuid(ref id, ref adapterId, out adapter) != 0 || adapter == null) return -1;
        if (adapter.GetProperty(12, new UIntPtr(1), out value) != 0) return -1;
        return value != 0 ? 1 : 0;
      } catch (Exception) {
        return -1;
      }
    }

    static Card Describe(AdapterInfo info) {
      Card card = new Card();
      card.Key = String.Format("0x{0:x8}_0x{1:x8}", info.Id.High, info.Id.Low);
      card.Name = AskText(info.Handle, 65, 8192);
      if (card.Name.Length == 0) card.Name = AskText(info.Handle, 8, 2080);
      byte[] type = Ask(info.Handle, 15, 4);
      if (type != null) card.Flags = BitConverter.ToUInt32(type, 0);
      byte[] memory = Ask(info.Handle, 3, 24);
      if (memory != null) card.Memory = BitConverter.ToInt64(memory, 0);
      byte[] now = Ask(info.Handle, 62, 64);
      if (now != null) {
        card.Fan = BitConverter.ToUInt32(now, 48);
        card.Temperature = BitConverter.ToUInt32(now, 56);
      }
      byte[] limits = Ask(info.Handle, 63, 40);
      if (limits != null) card.MaxFan = BitConverter.ToUInt32(limits, 24);
      int integrated;
      if (!known.TryGetValue(card.Key, out integrated)) {
        integrated = AskIntegrated(info.Id);
        known[card.Key] = integrated;
      }
      card.Integrated = integrated;
      return card;
    }

    public static Card[] Cards() {
      List<Card> cards = new List<Card>();
      Adapters adapters = new Adapters();
      if (D3DKMTEnumAdapters2(ref adapters) != 0 || adapters.Count == 0 || adapters.Count > 256) return cards.ToArray();
      int size = Marshal.SizeOf(typeof(AdapterInfo));
      IntPtr list = Marshal.AllocHGlobal(size * (int)adapters.Count);
      try {
        adapters.List = list;
        if (D3DKMTEnumAdapters2(ref adapters) != 0) return cards.ToArray();
        for (int i = 0; i < adapters.Count; i++) {
          AdapterInfo info = (AdapterInfo)Marshal.PtrToStructure(new IntPtr(list.ToInt64() + i * size), typeof(AdapterInfo));
          try {
            cards.Add(Describe(info));
          } catch (Exception) {
          } finally {
            Closing closing = new Closing();
            closing.Handle = info.Handle;
            D3DKMTCloseAdapter(ref closing);
          }
        }
      } finally {
        Marshal.FreeHGlobal(list);
      }
      return cards.ToArray();
    }

    public static int[] CoreClasses() {
      SortedDictionary<byte, int> classes = new SortedDictionary<byte, int>();
      uint length = 0;
      GetLogicalProcessorInformationEx(0, IntPtr.Zero, ref length);
      if (length == 0) return new int[0];
      IntPtr buffer = Marshal.AllocHGlobal((int)length);
      try {
        if (!GetLogicalProcessorInformationEx(0, buffer, ref length)) return new int[0];
        int at = 0;
        while (at + 10 <= length) {
          int size = Marshal.ReadInt32(buffer, at + 4);
          if (size <= 0) break;
          byte kind = Marshal.ReadByte(buffer, at + 9);
          int count;
          classes.TryGetValue(kind, out count);
          classes[kind] = count + 1;
          at += size;
        }
      } finally {
        Marshal.FreeHGlobal(buffer);
      }
      int[] counts = new int[classes.Count];
      classes.Values.CopyTo(counts, 0);
      return counts;
    }
  }
}
`;

/** Some companies only allow a small part of the PowerShell language. Then there is no compiling and no [Console]. */
export const WINDOWS_SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
$ProgressPreference = 'SilentlyContinue'
$full = "$($ExecutionContext.SessionState.LanguageMode)" -eq 'FullLanguage'
if ($full) { try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { } }

function Send($value) {
  $line = ConvertTo-Json -InputObject $value -Compress -Depth 5
  if ($full) { [Console]::Out.WriteLine($line); [Console]::Out.Flush() } else { Write-Host $line }
}

$direct = $false
$note = $null
if (-not $full) { $note = 'This computer limits what PowerShell may do.' }
elseif ($env:DESKMOOD_PLAIN -eq '1') { $note = 'The reader stopped before, so it runs without its compiled part.' }
else {
  $code = @'
${NATIVE}
'@
  try { Add-Type -TypeDefinition $code -IgnoreWarnings -ErrorAction Stop; $direct = $true } catch { $note = "$($_.Exception.Message)" }
}

$ids = @{}
function Get-Cards {
  if (-not $direct) { return }
  foreach ($card in [Deskmood.Hardware]::Cards()) {
    if (-not $ids.ContainsKey($card.Key)) { $ids[$card.Key] = $ids.Count }
    $card
  }
}

function Send-Facts($cards) {
  $processors = @(Get-CimInstance -ClassName Win32_Processor -Property Name, Manufacturer, NumberOfCores, NumberOfLogicalProcessors, MaxClockSpeed, L3CacheSize | ForEach-Object {
    @{ name = $_.Name; maker = $_.Manufacturer; cores = $_.NumberOfCores; threads = $_.NumberOfLogicalProcessors; mhz = $_.MaxClockSpeed; cacheKb = $_.L3CacheSize }
  })
  $controllers = @(Get-CimInstance -ClassName Win32_VideoController -Property Name, AdapterCompatibility, DriverVersion, AdapterRAM, ConfigManagerErrorCode | ForEach-Object {
    @{ name = $_.Name; maker = $_.AdapterCompatibility; driver = $_.DriverVersion; memory = $_.AdapterRAM; error = $_.ConfigManagerErrorCode }
  })
  $registry = @(Get-ChildItem -LiteralPath 'HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}' | Where-Object { $_.PSChildName -match '^\d{4}$' } | ForEach-Object {
    $entry = Get-ItemProperty -LiteralPath $_.PSPath
    $size = $entry.'HardwareInformation.qwMemorySize'
    if ($size -is [array]) {
      $total = [double]0
      $part = [double]1
      foreach ($byte in $size) { $total += $byte * $part; $part *= 256 }
      $size = [int64]$total
    }
    @{ name = $entry.DriverDesc; driver = $entry.DriverVersion; memory = $size }
  })
  $adapters = @($cards | Where-Object { $_ } | ForEach-Object {
    $integrated = $null
    if ($_.Integrated -ge 0) { $integrated = $_.Integrated -eq 1 }
    @{ id = $ids[$_.Key]; name = $_.Name; flags = $_.Flags; integrated = $integrated; memory = $_.Memory }
  })
  $classes = @()
  if ($direct) { try { $classes = @([Deskmood.Hardware]::CoreClasses()) } catch { } }
  Send @{ kind = 'facts'; direct = $direct; note = $note; processors = $processors; coreClasses = $classes; adapters = $adapters; controllers = $controllers; registry = $registry }
}

function Get-Live($cards) {
  $speed = Get-CimInstance -ClassName Win32_PerfFormattedData_Counters_ProcessorInformation -Filter "Name='_Total'" -Property Name, ProcessorFrequency, PercentProcessorPerformance | Select-Object -First 1
  $busiest = @{}
  $used = @{}
  $answered = $false
  if ($cards.Count -gt 0) {
    $failed = $null
    $engines = @{}
    Get-CimInstance -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -Property Name, UtilizationPercentage -ErrorVariable failed | ForEach-Object {
      if ($_.Name -match 'luid_(0x[0-9a-f]+_0x[0-9a-f]+)_(phys_\d+_eng_\d+)') { $engines["$($Matches[1])|$($Matches[2])"] += [double]$_.UtilizationPercentage }
    }
    $answered = -not $failed
    foreach ($engine in $engines.Keys) {
      $key = ($engine -split '\|')[0]
      if (-not $busiest.ContainsKey($key) -or $engines[$engine] -gt $busiest[$key]) { $busiest[$key] = $engines[$engine] }
    }
    Get-CimInstance -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory -Property Name, DedicatedUsage | ForEach-Object {
      if ($_.Name -match 'luid_(0x[0-9a-f]+_0x[0-9a-f]+)_') { $used[$Matches[1]] += [double]$_.DedicatedUsage }
    }
  }
  $list = @($cards | Where-Object { $_ } | ForEach-Object {
    $percent = $null
    if ($busiest.ContainsKey($_.Key)) { $percent = $busiest[$_.Key] }
    elseif ($answered -and $used.ContainsKey($_.Key)) { $percent = 0 }
    @{ id = $ids[$_.Key]; percent = $percent; memoryUsed = $used[$_.Key]; temperature = $_.Temperature; fan = $_.Fan; maxFan = $_.MaxFan }
  })
  @{ kind = 'live'; mhz = $speed.ProcessorFrequency; performance = $speed.PercentProcessorPerformance; cards = $list }
}

$known = $null
while (Get-Process -Id ([int]$env:DESKMOOD_PARENT)) {
  $cards = @(Get-Cards)
  $now = "cards $(($cards | ForEach-Object { $ids[$_.Key] }) -join ',')"
  if ($now -ne $known) {
    Send-Facts $cards
    # The counters compare two moments, so the first answer says nothing.
    if ($null -eq $known) { $null = Get-Live $cards; Start-Sleep -Seconds 1 }
    $known = $now
  }
  Send (Get-Live $cards)
  Start-Sleep -Seconds 2
}
`;
