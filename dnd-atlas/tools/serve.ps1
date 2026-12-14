# Запуск локального сервера для «Кодекса героев».
# Пример:  powershell -ExecutionPolicy Bypass -File tools\serve.ps1
# Или через tools\serve.cmd (двойной клик).
param([int]$Port = 8123)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
if ([IO.Path]::GetFileName($root) -eq "tools") { $root = Split-Path -Parent $root }

function Find-Python {
    $candidates = @()
    $candidates += (Join-Path $env:USERPROFILE ".dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe")
    $candidates += "python", "py"
    foreach ($c in $candidates) {
        if ($c -and (Test-Path $c -ErrorAction SilentlyContinue)) { return $c }
    }
    return $null
}

$python = Find-Python
if (-not $python) {
    Write-Host "Python не найден. Откройте index.html двойным кликом (режим file:// обычно работает)." -ForegroundColor Yellow
    Start-Process (Join-Path $root "index.html")
    exit
}

$url = "http://127.0.0.1:$Port/index.html"
Write-Host ""
Write-Host "  Кодекс героев запущен:" -ForegroundColor DarkYellow
Write-Host "  $url" -ForegroundColor Green
Write-Host "  Остановить — Ctrl+C" -ForegroundColor DarkGray
Write-Host ""

Start-Process $url
Push-Location $root
try {
    & $python -m http.server $Port --bind 127.0.0.1 --directory $root
}
finally {
    Pop-Location
}