# Embeds Manrope and Inter into the deck and exports every slide to render/ for review.
# Needs Windows with PowerPoint. Run after "npm run build":
#   powershell -ExecutionPolicy Bypass -File finalize.ps1
# The fonts are loaded for this session only; nothing is installed.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$deck = Join-Path $here 'xBD_Project_Presentation.pptx'
$render = Join-Path $here 'render'
$fonts = 'inter\400Regular\Inter_400Regular.ttf', 'inter\700Bold\Inter_700Bold.ttf',
         'manrope\400Regular\Manrope_400Regular.ttf', 'manrope\700Bold\Manrope_700Bold.ttf' |
         ForEach-Object { Join-Path $here "node_modules\@expo-google-fonts\$_" }

Add-Type -Namespace Win32 -Name Fonts -MemberDefinition @'
[DllImport("gdi32.dll", CharSet = CharSet.Unicode)] public static extern int AddFontResource(string path);
[DllImport("gdi32.dll", CharSet = CharSet.Unicode)] public static extern bool RemoveFontResource(string path);
[DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr result);
'@
function Send-FontChange { $r = [IntPtr]::Zero; [void][Win32.Fonts]::SendMessageTimeout([IntPtr]0xffff, 0x1D, [IntPtr]::Zero, [IntPtr]::Zero, 2, 2000, [ref]$r) }

foreach ($f in $fonts) { if ([Win32.Fonts]::AddFontResource($f) -eq 0) { throw "could not load $f" } }
Send-FontChange
$app = $null; $pres = $null
try {
    $app = New-Object -ComObject PowerPoint.Application
    $pres = $app.Presentations.Open($deck, 0, 0, 0)   # read/write, keep title, no window
    $temp = Join-Path $here 'embedded.tmp.pptx'
    $pres.SaveAs($temp, 24, -1)                        # 24 = .pptx, -1 = embed TrueType fonts
    if (Test-Path $render) { Remove-Item -LiteralPath $render -Recurse -Force }
    $pres.Export($render, 'PNG', 1600, 900)
    "slides: $($pres.Slides.Count)"
    $pres.Close(); $pres = $null
    Move-Item -LiteralPath $temp -Destination $deck -Force
    "saved with embedded fonts: $([math]::Round((Get-Item $deck).Length / 1MB, 1)) MB"
} finally {
    if ($pres) { $pres.Close() }
    if ($app -and $app.Presentations.Count -eq 0) { $app.Quit() }
    foreach ($f in $fonts) { [void][Win32.Fonts]::RemoveFontResource($f) }
    Send-FontChange
}
