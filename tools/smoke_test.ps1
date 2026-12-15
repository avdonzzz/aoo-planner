<#
Smoke test for the Windows server, run after every install or update. Read-only: it only opens pages.

    powershell -ExecutionPolicy Bypass -File tools\smoke_test.ps1
    powershell -ExecutionPolicy Bypass -File tools\smoke_test.ps1 -Config ai-dev\smoke.json

ai-dev\smoke.json lists what to check:
    {
      "checks": [
        {"name": "Sign-in page",  "url": "https://localhost:5000/login", "expect": 200, "contains": "Sign in"},
        {"name": "Health",        "url": "https://localhost:5000/health", "expect": 200},
        {"name": "Not public",    "url": "https://localhost:5000/settings", "expect": [302, 401, 403]}
      ],
      "services": ["OT-Platform"]          optional: Windows services that must be Running
    }

Prints one line per check and a result line to paste into the handover entry ("Verified on Windows: ...").
Self-signed certificates are accepted for these local checks only.
#>
param([string]$Config = "ai-dev\smoke.json")

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$path = if ([System.IO.Path]::IsPathRooted($Config)) { $Config } else { Join-Path $root $Config }
$cfg = Get-Content $path -Raw | ConvertFrom-Json

# Accept the local self-signed certificate (this script only talks to this machine).
if ($PSVersionTable.PSVersion.Major -lt 6) {
    Add-Type @"
using System.Net; using System.Security.Cryptography.X509Certificates;
public class TrustLocal : ICertificatePolicy { public bool CheckValidationResult(ServicePoint s, X509Certificate c, WebRequest r, int p) { return true; } }
"@
    [System.Net.ServicePointManager]::CertificatePolicy = New-Object TrustLocal
    [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12
}

$pass = 0; $fail = 0
foreach ($c in $cfg.checks) {
    $expect = @($c.expect)
    try {
        $args = @{ Uri = $c.url; UseBasicParsing = $true; MaximumRedirection = 0; TimeoutSec = 15 }
        if ($PSVersionTable.PSVersion.Major -ge 6) { $args.SkipCertificateCheck = $true; $args.SkipHttpErrorCheck = $true }
        $r = Invoke-WebRequest @args
        $code = [int]$r.StatusCode; $body = $r.Content
    } catch [System.Net.WebException] {
        $resp = $_.Exception.Response
        if ($resp) { $code = [int]$resp.StatusCode; $body = "" } else { $code = 0; $body = $_.Exception.Message }
    } catch {
        $code = 0; $body = $_.Exception.Message
    }
    $ok = $expect -contains $code
    if ($ok -and $c.contains) { $ok = $body -like "*$($c.contains)*" }
    if ($ok) { $pass++; Write-Host ("  ok    {0,-28} HTTP {1}" -f $c.name, $code) }
    else { $fail++; Write-Host ("  FAIL  {0,-28} HTTP {1} (expected {2}{3})" -f $c.name, $code, ($expect -join "/"), $(if ($c.contains) { " containing '$($c.contains)'" } else { "" })) -ForegroundColor Red }
}
foreach ($s in @($cfg.services)) {
    if (-not $s) { continue }
    $svc = Get-Service -Name $s -ErrorAction SilentlyContinue
    if ($svc -and $svc.Status -eq "Running") { $pass++; Write-Host ("  ok    service {0,-20} Running" -f $s) }
    else { $fail++; Write-Host ("  FAIL  service {0,-20} {1}" -f $s, $(if ($svc) { $svc.Status } else { "not found" })) -ForegroundColor Red }
}
$stamp = Get-Date -Format "yyyy-MM-dd HH:mm"
Write-Host ""
Write-Host "Verified on Windows ($env:COMPUTERNAME, $stamp): $pass passed, $fail failed."
if ($fail) { exit 1 } else { exit 0 }
