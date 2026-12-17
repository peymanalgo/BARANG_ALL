# Tells whether the Peyrang mobile app can reach BARANG Core through a VPS, from wherever this script runs -
# on the VPS itself, or on any other Windows machine (the internet). It only needs curl.exe, which Windows 10
# (1803+) and Windows Server 2019+ carry.
#
#   powershell -File check-public-api.ps1                                   # erp-barang.ir / 94.184.41.49
#   powershell -File check-public-api.ps1 -Domain www.erp-barang.ir -IpAddress 94.184.41.49
#   powershell -File check-public-api.ps1 -PlainHttp -Domain 192.168.100.34:8088 -IpAddress 192.168.100.34
#                                                                           # a gateway on the local network
#
# Exit code 0 = the app works through the domain; 1 = a required check failed. The production build of the app
# (tools/build-android.mjs --production) tries the static IP over HTTPS, then the domain over HTTPS, then the
# static IP over plain HTTP - so the domain checks are the ones that must pass.
param(
    [string]$Domain = "erp-barang.ir",
    [string]$IpAddress = "94.184.41.49",
    [string]$CompanyId = "42f0e459-6095-45bb-aa13-f38126d91d9c",
    [switch]$PlainHttp
)

$ErrorActionPreference = "Continue"
if (-not (Get-Command curl.exe -ErrorAction SilentlyContinue)) {
    Write-Host "curl.exe not found on this machine."
    exit 1
}

function Get-Url([string]$Url) {
    $file = [System.IO.Path]::GetTempFileName()
    $headerFile = [System.IO.Path]::GetTempFileName()
    $summary = & curl.exe -s -m 15 -o $file -D $headerFile -w "%{http_code}|%{content_type}" -H "X-Company-ID: $CompanyId" -H "Accept: application/json" $Url
    $text = ""
    if (Test-Path $file) {
        $text = [string](Get-Content $file -Raw -ErrorAction SilentlyContinue)
        Remove-Item $file -Force -ErrorAction SilentlyContinue
    }
    $headers = @{}
    if (Test-Path $headerFile) {
        foreach ($line in (Get-Content $headerFile -ErrorAction SilentlyContinue)) {
            if ($line -match '^([A-Za-z0-9-]+):\s*(.*)$') { $headers[$matches[1].ToLower()] = $matches[2].Trim() }
        }
        Remove-Item $headerFile -Force -ErrorAction SilentlyContinue
    }
    $parts = "$summary".Split("|")
    [pscustomobject]@{
        Code = $parts[0]
        Type = $(if ($parts.Length -gt 1) { $parts[1] } else { "" })
        Text = $text
        Server = [string]$headers["server"]
        Upstream = [string]$headers["x-gateway-upstream"]
    }
}

$failures = 0
function Report([string]$Name, [bool]$Ok, [string]$Detail, [bool]$Required = $true) {
    $tag = "PASS"
    if (-not $Ok) {
        $tag = "INFO"
        if ($Required) { $tag = "FAIL"; $script:failures++ }
    }
    Write-Host ("[{0}] {1}" -f $tag, $Name)
    Write-Host ("       {0}" -f $Detail)
}

# What the status of an /api/ request means here, as far as the headers and body tell.
function Describe-Api($Result) {
    $servedBy = ""
    if ($Result.Server) { $servedBy = " served by $($Result.Server)" }
    switch ($Result.Code) {
        "200" {
            if ($Result.Text.TrimStart().StartsWith("{")) { return "answers JSON." }
            return "answers 200 but not with JSON$($servedBy): another site catches /api/ - the location was not added, or nginx was not reloaded."
        }
        "401" {
            if ($Result.Text -like "*security.authentication.required*") {
                return "401 from Core (security.authentication.required): the request names a company (X-Company-ID) without a session. Outside development Core refuses that - the gateway has to pass the header on only next to a session (update the gateway)."
            }
            return "401$($servedBy): this route needs a session."
        }
        "404" {
            if ($Result.Server -like "nginx*") { return "404 from nginx (HTML page): /api/ is not forwarded yet - the locations of deploy/nginx-gateway.snippet.conf are missing in the HTTPS server block." }
            if ($Result.Server -like "Kestrel*") { return "404 from Core itself (empty body): /api/ reaches Core, but the Core on this server does not know the route - it is older than the app; update Core from the repository." }
            return "404$($servedBy): /api/ is not forwarded to the gateway."
        }
        "301" { return "301: this address only redirects; /api/ is not served here (a port-80 block that still redirects everything)." }
        "302" { return "302$($servedBy): this address redirects to another page; /api/ is not served here." }
        "502" {
            if ($Result.Text -like "*gateway.upstream_unreachable*") { return "502 from the gateway: it runs, but cannot reach the Core API (wrong -CoreApiUrl / LOCAL_CORE_API_URL, or Core is down)." }
            return "502$($servedBy): nginx forwards /api/, but nothing answers on the gateway port (gateway not running, or another port in proxy_pass)."
        }
        "503" { return "503: nginx forwards /api/, but the gateway reports its upstream as unavailable (Core API not reachable from the gateway)." }
        "504" { return "504: the answer from behind nginx took too long." }
        "429" { return "429: Core's rate limit (RateLimits:*PerMinute in the environment of Core); it is shared by every caller - raise the limits there." }
        "000" { return "no answer: the connection failed, or TLS was refused (the certificate does not cover this address)." }
        default { return ("HTTP {0}{1}." -f $Result.Code, $servedBy) }
    }
}

$scheme = "https"
if ($PlainHttp) { $scheme = "http" }
$hasWww = $Domain -notmatch '[:\d]$' -or $Domain -match '[a-z]$'
$www = if ($Domain -like "www.*") { $Domain } else { "www.$Domain" }
$base = "{0}://{1}" -f $scheme, $Domain
$settingsPath = "/api/v1/public/site/settings"

Write-Host ("Mobile app reachability check - {0}, static IP {1}" -f $base, $IpAddress)
Write-Host ""

# --- on the VPS itself (informational anywhere else) ---------------------------------------
$local = Get-Url "http://127.0.0.1:8080/health"
if ($local.Code -eq "000") {
    Report "Core API on this machine" $false "not at http://127.0.0.1:8080 (normal when this script does not run on the VPS)." $false
} else {
    Report "Core API on this machine" ($local.Code -eq "200") ("http://127.0.0.1:8080/health -> HTTP {0}." -f $local.Code)
}

$gateway = Get-Url "http://127.0.0.1:8088/healthz"
$gatewayDirect = Get-Url "http://127.0.0.1:8090/healthz"
if ($gateway.Code -eq "000" -and $gatewayDirect.Code -eq "000") {
    Report "Mobile gateway on this machine" $false "not listening on 127.0.0.1:8090 or 127.0.0.1:8088 (normal when this script does not run on the VPS)." $false
} elseif ($gateway.Code -eq "200" -or $gatewayDirect.Code -eq "200") {
    $where = "127.0.0.1:8090 (startup task, or gateway container)"
    if ($gateway.Code -eq "200") { $where = "127.0.0.1:8088 (web container of the app stack)" }
    Report "Mobile gateway on this machine" $true ("listening on {0}." -f $where)
} else {
    $port = "8090"
    $code = $gatewayDirect.Code
    if ($gateway.Code -ne "000") { $port = "8088"; $code = $gateway.Code }
    Report "Mobile gateway on this machine" $false ("it listens on {0} but /healthz gave HTTP {1}." -f $port, $code)
}

# --- from the internet --------------------------------------------------------------------
$api = Get-Url ("{0}{1}" -f $base, $settingsPath)
Report ("API over {0} on the domain" -f $scheme) ($api.Code -eq "200" -and $api.Text.TrimStart().StartsWith("{")) ("{0}{1} -> {2}" -f $base, $settingsPath, (Describe-Api $api))

if ($hasWww) {
    $apiWww = Get-Url ("{0}://{1}{2}" -f $scheme, $www, $settingsPath)
    Report "API on www" ($apiWww.Code -eq "200") ("{0}://{1}{2} -> {3}" -f $scheme, $www, $settingsPath, (Describe-Api $apiWww)) $false
}

$apiIp = Get-Url ("https://{0}{1}" -f $IpAddress, $settingsPath)
if ($apiIp.Code -eq "200") {
    Report "API by the static IP over HTTPS" $true "works: the certificate covers the IP, so the app uses this secure path first." $false
} else {
    Report "API by the static IP over HTTPS" $false "not possible: the certificate does not cover the IP (the app then goes on to the domain). Optional; step D of deploy/VPS-PROMPT-FA.md." $false
}

$apiIpHttp = Get-Url ("http://{0}{1}" -f $IpAddress, $settingsPath)
if ($apiIpHttp.Code -eq "200" -and $apiIpHttp.Text.TrimStart().StartsWith("{")) {
    Report "API by the static IP over plain HTTP" $true "works (the app's last resort when the domain does not answer)." $false
} else {
    Report "API by the static IP over plain HTTP" $false ("{0} Optional: deploy/nginx-ip-http.snippet.conf in the port-80 server block." -f (Describe-Api $apiIpHttp)) $false
}

# --- behind the API: images and sign-in ----------------------------------------------------
if ($api.Code -eq "200") {
    $me = Get-Url ("{0}/api/v1/auth/me" -f $base)
    Report "Sign-in endpoints reach Core" ($me.Code -eq "401") ("{0}/api/v1/auth/me without a token -> HTTP {1} (401 expected)." -f $base, $me.Code)

    # An image of the catalog the way a phone loads it: through /media-proxy, or straight from the storage address
    # Core writes when that is a public one (a deployment that serves /barang-public/ on its own domain).
    $catalog = Get-Url ("{0}/api/v1/public/catalog?pageSize=3&culture=fa" -f $base)
    $loopback = [regex]::Match($catalog.Text, 'https?://(?:127\.0\.0\.1|localhost)(?::\d+)?/barang-public/[^"\s\\]+')
    $proxied = [regex]::Match($catalog.Text, 'https?://[^"\s\\]+/media-proxy\?u=[^"\s\\]+')
    $public = [regex]::Match($catalog.Text, 'https?://(?!(?:127\.0\.0\.1|localhost)[:/"\s\\])[^"\s\\]+/barang-public/[^"\s\\]+')
    if ($loopback.Success) {
        Report "Images of the catalog" $false ("Core returns a loopback address that was not rewritten ({0}...): no phone can load it - the answer did not come through the gateway." -f $loopback.Value.Substring(0, [Math]::Min(60, $loopback.Value.Length)))
    } elseif ($proxied.Success) {
        $image = Get-Url $proxied.Value
        Report "Images of the catalog" ($image.Code -eq "200" -and $image.Type -notlike "text/html*") ("{0}... -> HTTP {1} ({2}), served through /media-proxy." -f $proxied.Value.Substring(0, [Math]::Min(60, $proxied.Value.Length)), $image.Code, $image.Type)
    } elseif ($public.Success) {
        $image = Get-Url $public.Value
        Report "Images of the catalog" ($image.Code -eq "200" -and $image.Type -notlike "text/html*") ("{0}... -> HTTP {1} ({2}), served by the domain itself." -f $public.Value.Substring(0, [Math]::Min(60, $public.Value.Length)), $image.Code, $image.Type)
    } else {
        Report "Images of the catalog" $false "no image address found in the catalog answer (HTTP $($catalog.Code)); check one by hand." $false
    }
} else {
    Report "Sign-in endpoints reach Core" $false "skipped: the API does not answer on the domain yet." $false
    Report "Images of the catalog" $false "skipped: the API does not answer on the domain yet." $false
}

Write-Host ""
if ($failures -gt 0) {
    Write-Host ("RESULT: {0} required check(s) failed. The app cannot work through {1} yet." -f $failures, $base)
    Write-Host "Next: VPS-PROMPT-FA.md (next to this script in the server kit, or deploy/VPS-PROMPT-FA.md in the repository)."
    exit 1
}
Write-Host ("RESULT: the app can work through {0}." -f $base)
exit 0
