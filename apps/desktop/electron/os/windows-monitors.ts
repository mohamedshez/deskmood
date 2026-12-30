/**
 * Windows PowerShell cannot call IUnknown methods through late binding. Keep the methods
 * in SDK order, including the two colour slots before SetPosition. GetMonitorRECT must
 * preserve S_FALSE because Windows also lists disconnected monitors with saved pictures.
 */
const monitors = `
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

[ComImport, Guid("B92B56A9-8B55-4E14-9A89-0199BBB6F93B"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDesktopWallpaper {
    void SetWallpaper([MarshalAs(UnmanagedType.LPWStr)] string id, [MarshalAs(UnmanagedType.LPWStr)] string file);
    void GetWallpaper([MarshalAs(UnmanagedType.LPWStr)] string id, [MarshalAs(UnmanagedType.LPWStr)] out string file);
    void GetMonitorDevicePathAt(uint index, [MarshalAs(UnmanagedType.LPWStr)] out string id);
    void GetMonitorDevicePathCount(out uint count);
    [PreserveSig] int GetMonitorRECT([MarshalAs(UnmanagedType.LPWStr)] string id, out Rect rect);
    void SetBackgroundColor(uint colour);
    void GetBackgroundColor(out uint colour);
    void SetPosition(int position);
    void GetPosition(out int position);
}

[StructLayout(LayoutKind.Sequential)]
struct Rect { public int Left, Top, Right, Bottom; }

public static class MonitorWallpaper {
    static readonly IDesktopWallpaper desktop = (IDesktopWallpaper)Activator.CreateInstance(
        Type.GetTypeFromCLSID(new Guid("C2CF3110-460E-4FC1-B9D0-8A1C0C9CC4BD")));

    public static string[] Connected() {
        uint count;
        desktop.GetMonitorDevicePathCount(out count);
        var ids = new List<string>();
        for (uint i = 0; i < count; ++i) {
            string id;
            desktop.GetMonitorDevicePathAt(i, out id);
            Rect rect;
            int result = desktop.GetMonitorRECT(id, out rect);
            Marshal.ThrowExceptionForHR(result);
            if (result == 0) ids.Add(id);
        }
        return ids.ToArray();
    }

    [DllImport("user32.dll")]
    static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);

    public static int[] Pixels(string id) {
        // PowerShell can report scaled logical coordinates. Request per-monitor DPI awareness for this read only.
        IntPtr previous = IntPtr.Zero;
        try {
            try { previous = SetThreadDpiAwarenessContext(new IntPtr(-3)); }
            catch (EntryPointNotFoundException) { } // Windows 10 before 1607
            Rect rect;
            if (desktop.GetMonitorRECT(id, out rect) != 0) throw new InvalidOperationException("Monitor disconnected.");
            return new int[] { rect.Right - rect.Left, rect.Bottom - rect.Top };
        } finally {
            if (previous != IntPtr.Zero) SetThreadDpiAwarenessContext(previous);
        }
    }

    public static string Read(string id) {
        string file;
        desktop.GetWallpaper(id, out file);
        return file;
    }

    public static int Position() {
        int position;
        desktop.GetPosition(out position);
        return position;
    }

    public static void Fit(int position) { desktop.SetPosition(position); }
    public static void Set(string id, string file) { desktop.SetWallpaper(id, file); }
}
'@
`;

/** Keep user paths in JSON data, never in the PowerShell or C# source. */
export const readMonitors = `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
${monitors}
$kind = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Wallpapers' -ErrorAction SilentlyContinue
$connected = @(foreach ($id in [MonitorWallpaper]::Connected()) {
  $pixels = [MonitorWallpaper]::Pixels($id)
  @{ screen = $id; file = [MonitorWallpaper]::Read($id); size = @{ width = $pixels[0]; height = $pixels[1] } }
})
if ($connected.Count -eq 0) { throw 'Windows did not report a connected monitor.' }
@{ monitors = $connected; position = [MonitorWallpaper]::Position(); kind = $kind.BackgroundType } | ConvertTo-Json -Depth 4 -Compress
`;

export const writeMonitors = `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
${monitors}
$changes = ConvertFrom-Json -InputObject $env:DESKMOOD_MONITORS
$changes = @($changes)
$connected = [MonitorWallpaper]::Connected()
foreach ($item in $changes) {
  if ($connected -notcontains $item.screen) { throw 'A monitor was disconnected. Try again when it is connected.' }
}
# Windows shares the fit setting. Changing it for a subset would also affect a manual choice.
if ($changes.Count -eq $connected.Length) {
  [MonitorWallpaper]::Fit([int]$env:DESKMOOD_POSITION)
}
foreach ($item in $changes) {
  [MonitorWallpaper]::Set($item.screen, $item.file)
}
`;
