param(
  [int]$Port = 5199,
  [string]$Root = ''
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($Root)) {
  $Root = Split-Path -Parent $MyInvocation.MyCommand.Definition
}
$Root = [System.IO.Path]::GetFullPath((Resolve-Path -LiteralPath $Root).Path)

$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.htm'  = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'text/javascript; charset=utf-8'
  '.mjs'  = 'text/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.wasm' = 'application/wasm'
  '.task' = 'application/octet-stream'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.png'  = 'image/png'
  '.webp' = 'image/webp'
  '.svg'  = 'image/svg+xml'
  '.ico'  = 'image/x-icon'
  '.mp3'  = 'audio/mpeg'
  '.m4a'  = 'audio/mp4'
  '.aac'  = 'audio/aac'
  '.wav'  = 'audio/wav'
  '.ogg'  = 'audio/ogg'
  '.flac' = 'audio/flac'
  '.mp4'  = 'video/mp4'
  '.webm' = 'video/webm'
  '.txt'  = 'text/plain; charset=utf-8'
  '.lrc'  = 'text/plain; charset=utf-8'
  '.md'   = 'text/plain; charset=utf-8'
  '.woff' = 'font/woff'
  '.woff2' = 'font/woff2'
  '.ttf'  = 'font/ttf'
}

$listener = $null
$startPort = $Port
for ($p = $startPort; $p -lt ($startPort + 40); $p++) {
  try {
    $try = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $p)
    $try.Start()
    $listener = $try
    $Port = $p
    break
  } catch {
  }
}
if ($null -eq $listener) {
  Write-Host 'ERROR: no free local port found.'
  Read-Host 'Press Enter to exit'
  exit 1
}

$url = 'http://127.0.0.1:' + $Port + '/'
Write-Host ''
Write-Host '  Shiguang Christmas Tree  ->  ' $url
Write-Host '  Keep this window open. Close it to stop the site.'
Write-Host ''
try { Start-Process $url } catch { }

function Send-Text($stream, [string]$status, [string]$body) {
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($body)
  $head = "HTTP/1.1 $status`r`nContent-Type: text/plain; charset=utf-8`r`nContent-Length: $($bytes.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
  $hb = [System.Text.Encoding]::ASCII.GetBytes($head)
  $stream.Write($hb, 0, $hb.Length)
  $stream.Write($bytes, 0, $bytes.Length)
}

while ($true) {
  $client = $null
  try {
    $client = $listener.AcceptTcpClient()
  } catch {
    break
  }

  $stream = $null
  $fs = $null
  try {
    $client.ReceiveTimeout = 4000
    $client.SendTimeout = 120000
    $client.NoDelay = $true
    $stream = $client.GetStream()

    $ms = New-Object System.IO.MemoryStream
    $buf = New-Object byte[] 8192
    while ($ms.Length -lt 65536) {
      $n = $stream.Read($buf, 0, $buf.Length)
      if ($n -le 0) { break }
      $ms.Write($buf, 0, $n)
      $text = [System.Text.Encoding]::ASCII.GetString($ms.ToArray())
      if ($text.Contains("`r`n`r`n")) { break }
    }
    $head = [System.Text.Encoding]::ASCII.GetString($ms.ToArray())
    if ($head.Length -eq 0) { throw 'empty request' }

    $lines = $head -split "`r`n"
    $first = $lines[0].Split(' ')
    if ($first.Length -lt 2) { throw 'bad request line' }
    $method = $first[0].ToUpper()
    $rawPath = $first[1]

    $rangeHeader = $null
    foreach ($line in $lines) {
      if ($line -like 'Range:*') { $rangeHeader = $line.Substring(6).Trim() }
    }

    $q = $rawPath.IndexOf('?')
    if ($q -ge 0) { $rawPath = $rawPath.Substring(0, $q) }
    $decoded = [System.Uri]::UnescapeDataString($rawPath)
    if ($decoded -eq '/' -or $decoded -eq '') { $decoded = '/index.html' }

    $parts = $decoded.Split('/') | Where-Object { $_ -ne '' }
    $bad = $false
    foreach ($part in $parts) {
      if ($part -eq '..' -or $part.StartsWith('.')) { $bad = $true }
    }
    if ($bad) {
      Send-Text $stream '403 Forbidden' 'Forbidden'
      throw 'blocked path'
    }

    $target = $Root
    foreach ($part in $parts) { $target = Join-Path $target $part }
    $targetFull = [System.IO.Path]::GetFullPath($target)

    if (-not $targetFull.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase)) {
      Send-Text $stream '403 Forbidden' 'Forbidden'
      throw 'outside root'
    }
    if (-not [System.IO.File]::Exists($targetFull)) {
      Send-Text $stream '404 Not Found' 'Not found'
      throw 'not found'
    }

    $size = (New-Object System.IO.FileInfo($targetFull)).Length
    $ext = [System.IO.Path]::GetExtension($targetFull).ToLower()
    $ctype = $mime[$ext]
    if (-not $ctype) { $ctype = 'application/octet-stream' }

    $start = 0
    $end = $size - 1
    $status = '200 OK'
    if ($rangeHeader -and $size -gt 0) {
      $spec = ($rangeHeader -split '=')[1]
      if ($spec) { $spec = ($spec -split ',')[0].Trim() }
      $dash = $spec.IndexOf('-')
      if ($dash -ge 0) {
        $a = $spec.Substring(0, $dash)
        $b = $spec.Substring($dash + 1)
        if ($a -ne '') {
          $start = [int]$a
          if ($b -ne '') { $end = [int]$b } else { $end = $size - 1 }
        } else {
          $start = [Math]::Max(0, $size - [int]$b)
          $end = $size - 1
        }
        if ($start -lt 0) { $start = 0 }
        if ($end -gt ($size - 1)) { $end = $size - 1 }
        if ($end -lt $start) {
          $rb = [System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 416 Range Not Satisfiable`r`nContent-Range: bytes */$size`r`nContent-Length: 0`r`nConnection: close`r`n`r`n")
          $stream.Write($rb, 0, $rb.Length)
          throw 'bad range'
        }
        $status = '206 Partial Content'
      }
    }

    $len = $end - $start + 1
    if ($size -eq 0) { $len = 0; $start = 0; $end = -1 }

    $sb = New-Object System.Text.StringBuilder
    [void]$sb.Append("HTTP/1.1 $status`r`n")
    [void]$sb.Append("Content-Type: $ctype`r`n")
    [void]$sb.Append("Content-Length: $len`r`n")
    [void]$sb.Append("Accept-Ranges: bytes`r`n")
    if ($status -eq '206 Partial Content') {
      [void]$sb.Append("Content-Range: bytes $start-$end/$size`r`n")
    }
    [void]$sb.Append("Cache-Control: no-cache`r`n")
    [void]$sb.Append("X-Content-Type-Options: nosniff`r`n")
    [void]$sb.Append("Connection: close`r`n`r`n")
    $hb = [System.Text.Encoding]::ASCII.GetBytes($sb.ToString())
    $stream.Write($hb, 0, $hb.Length)

    if ($method -ne 'HEAD' -and $len -gt 0) {
      $fs = [System.IO.File]::Open($targetFull, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
      [void]$fs.Seek($start, [System.IO.SeekOrigin]::Begin)
      $chunk = New-Object byte[] 262144
      $remain = $len
      while ($remain -gt 0) {
        $want = [Math]::Min($chunk.Length, $remain)
        $r = $fs.Read($chunk, 0, $want)
        if ($r -le 0) { break }
        $stream.Write($chunk, 0, $r)
        $remain = $remain - $r
      }
    }
  } catch {
  } finally {
    if ($fs) { try { $fs.Close() } catch { } }
    if ($stream) { try { $stream.Flush(); $stream.Close() } catch { } }
    if ($client) { try { $client.Close() } catch { } }
  }
}
