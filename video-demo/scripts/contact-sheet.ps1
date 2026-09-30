param([string]$CaptureSet = 'qa-all', [string]$OutputPrefix = 'contact')
Add-Type -AssemblyName System.Drawing
$frames = @(Get-ChildItem -LiteralPath "$PSScriptRoot/../out/$CaptureSet" -Filter '*.png' | Sort-Object Name)
for ($page = 0; $page -lt 4; $page++) {
  $sheet = [System.Drawing.Bitmap]::new(1920, 2160)
  $canvas = [System.Drawing.Graphics]::FromImage($sheet)
  for ($cell = 0; $cell -lt 8; $cell++) {
    $source = [System.Drawing.Image]::FromFile($frames[$page * 8 + $cell].FullName)
    $canvas.DrawImage($source, ($cell % 2) * 960, [math]::Floor($cell / 2) * 540, 960, 540)
    $source.Dispose()
  }
  $sheet.Save("$PSScriptRoot/../out/$OutputPrefix-$page.png")
  $canvas.Dispose()
  $sheet.Dispose()
}
