# Reads the text out of an image with the OCR engine built into Windows (no install).
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File tools/ocr.ps1 "public/images/Menu1.jpeg"
param([Parameter(Mandatory=$true)][string]$Path)

Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Await($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  $netTask.Result
}

$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType=WindowsRuntime]

$full = (Resolve-Path $Path).Path
$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($full)) ([Windows.Storage.StorageFile])
$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])

$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if ($null -eq $engine) {
  $langs = [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages
  Write-Output "OCR_LANGUAGES_AVAILABLE: $($langs | ForEach-Object { $_.LanguageTag })"
  $first = $langs | Select-Object -First 1
  if ($null -ne $first) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($first) }
}
if ($null -eq $engine) { Write-Output "NO_OCR_ENGINE"; exit 1 }

Write-Output "OCR_LANGUAGE: $($engine.RecognizerLanguage.LanguageTag)"
Write-Output "IMAGE_SIZE: $($decoder.PixelWidth)x$($decoder.PixelHeight)"
$result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
# "y<TAB>x<TAB>text" so lines can be re-grouped into rows by position, keeping each price with its own dish.
foreach ($line in $result.Lines) {
  $words = $line.Words
  if ($null -eq $words -or $words.Count -eq 0) { continue }
  $top = ($words | ForEach-Object { $_.BoundingRect.Top } | Measure-Object -Minimum).Minimum
  $left = ($words | ForEach-Object { $_.BoundingRect.Left } | Measure-Object -Minimum).Minimum
  Write-Output ("{0}`t{1}`t{2}" -f [int]$top, [int]$left, $line.Text)
}
