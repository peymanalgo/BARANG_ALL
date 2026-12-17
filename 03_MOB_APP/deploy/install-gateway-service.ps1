# Keeps the mobile gateway running on a Windows server: a task that starts a small supervisor at boot as SYSTEM,
# which runs the gateway and starts it again whenever it ends (Task Scheduler itself does not start a task again
# once its program has ended). For a VPS where the gateway cannot run in Docker (otherwise
# deploy/docker-compose*.yml is the way). The nginx of the server then has to proxy /api/ and /media-proxy to
# http://127.0.0.1:8090: the two locations are in deploy/nginx-gateway.snippet.conf.
#
# A scheduled task rather than a Windows service: the Service Control Manager only accepts programs that talk to
# it, which node does not - after 30 seconds it reports "failed to start" and kills them.
#
#   PowerShell (Administrator), in <kit or repo>\03_MOB_APP\deploy:
#   ./install-gateway-service.ps1 -SkipBuild             the server kit: gateway built, node.exe bundled
#   ./install-gateway-service.ps1                       from the repository: builds first, needs Node.js 20+ and npm
#   ./install-gateway-service.ps1 -CoreApiUrl http://127.0.0.1:8080 -PublicUrl https://erp-barang.ir -Port 8090 `
#       -MediaSourceUrl http://127.0.0.1:9000 -MediaRewriteHosts 94.184.41.49
#
# Running it again replaces the task. The gateway listens on the loopback of this machine only (HOST=127.0.0.1);
# the Internet reaches it through nginx. Its output goes to gateway\gateway-service.log.
# The task and its log are visible to administrators only: use an elevated PowerShell for the commands below.
#
#   -CoreApiUrl         the Core API of this machine as the gateway reaches it
#   -PublicUrl          the address devices use for /media-proxy (the public HTTPS address of the server)
#   -MediaSourceUrl     only when the address Core writes for images is not reachable from here as written
#                       (the address is still rewritten in the answers; this is where the file is fetched from)
#   -MediaRewriteHosts  only when Core writes image addresses on a host other than 127.0.0.1 / localhost
#                       (FileStorage:PublicEndpoint set to a domain or the static IP): that host, comma separated
param(
    [string]$TaskName = "BARANG Mobile Gateway",
    [string]$CoreApiUrl = "http://127.0.0.1:8080",
    [string]$PublicUrl = "https://erp-barang.ir",
    [int]$Port = 8090,
    [string]$MediaSourceUrl = "",
    [string]$MediaRewriteHosts = "",
    [switch]$SkipBuild,
    [string]$NodePath = ""
)

$kitRoot = Split-Path -Parent $PSScriptRoot
$gatewayDir = Join-Path $kitRoot "gateway"
if (-not (Test-Path (Join-Path $gatewayDir "package.json"))) { throw "gateway folder not found next to deploy: $gatewayDir" }

# The server kit carries node.exe next to the gateway; otherwise Node.js has to be installed
if (-not $NodePath) {
    $bundled = Join-Path $kitRoot "node\node.exe"
    if (Test-Path $bundled) { $NodePath = $bundled } else { $NodePath = "node" }
}
$node = (Get-Command $NodePath -ErrorAction SilentlyContinue)
if (-not $node) { throw "Node.js not found ('$NodePath'): copy the server kit complete (node\node.exe) or install Node.js 20 or later" }
$node = $node.Source
$CoreApiUrl = $CoreApiUrl.TrimEnd("/")
$PublicUrl = $PublicUrl.TrimEnd("/")
$MediaSourceUrl = $MediaSourceUrl.TrimEnd("/")

$ErrorActionPreference = "Continue"
& $node -e "process.exit(Number(process.versions.node.split('.')[0]) < 20 ? 1 : 0)"
if ($LASTEXITCODE -ne 0) { throw "Node.js 20 or later is needed; found: $(& $node --version) ($node)" }

if ($SkipBuild) {
    foreach ($needed in @("dist\server.js", "node_modules\express\package.json")) {
        if (-not (Test-Path (Join-Path $gatewayDir $needed))) {
            throw "$needed is missing in $gatewayDir - the gateway is not built there: run without -SkipBuild (needs npm), or copy the server kit complete"
        }
    }
    Write-Host "==> using the gateway as it is (built already), node $(& $node --version)"
} else {
    $npm = (Get-Command npm.cmd -ErrorAction SilentlyContinue)
    if (-not $npm) { throw "npm not found in PATH: install Node.js 20 or later (it comes with npm), or use -SkipBuild with the built gateway of the server kit" }
    Write-Host "==> building the gateway with node $(& $node --version)"
    Push-Location $gatewayDir
    try {
        & npm.cmd ci --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw "npm ci failed (exit $LASTEXITCODE)" }
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw "npm run build failed (exit $LASTEXITCODE)" }
    } finally {
        Pop-Location
    }
}

# The task cannot carry environment variables and starts a program only once: this starter sets them, keeps the
# output of the gateway in gateway\gateway-service.log (it has no console) and starts the gateway again when it ends.
function ConvertTo-JsString([string]$Value) {
    return '"' + $Value.Replace('\', '\\').Replace('"', '\"') + '"'
}
$serverScript = Join-Path $gatewayDir "dist\server.js"
$launcher = Join-Path $gatewayDir "dist\run-service.js"
$launcherTemplate = @'
// Written by deploy/install-gateway-service.ps1 - environment, log and supervision of the gateway while it runs
// as a startup task.
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const log = fs.createWriteStream(path.join(__dirname, "..", "gateway-service.log"), { flags: "a" });
const stamp = () => new Date().toISOString() + " ";
const write = (message) => log.write(stamp() + message + "\n");
write("supervisor starting (pid " + process.pid + ")");

process.env.HOST = "127.0.0.1";
process.env.PORT = "__PORT__";
process.env.API_TARGET_MODE = "local";
process.env.LOCAL_CORE_API_URL = __CORE__;
process.env.PUBLIC_GATEWAY_BASE_URL = __PUBLIC__;
process.env.MEDIA_SOURCE_BASE_URL = __MEDIA_SOURCE__;
process.env.MEDIA_REWRITE_HOSTS = __MEDIA_HOSTS__;

// Task Scheduler starts this at boot but does not start a task again once its program has ended, so the gateway
// is started again here: 2 s after it ended, then 4, 8 ... up to 60 s. A gateway that ran for a minute counts as
// healthy and resets the delay.
let delaySeconds = 2;
function startGateway() {
    const startedAt = Date.now();
    const child = spawn(process.execPath, [path.join(__dirname, "server.js")], { stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.pipe(log, { end: false });
    child.stderr.pipe(log, { end: false });
    let ended = false;
    const endedWith = (reason) => {
        if (ended) return;
        ended = true;
        if (Date.now() - startedAt > 60000) delaySeconds = 2;
        write("gateway " + reason + " - starting again in " + delaySeconds + " s");
        const wait = delaySeconds;
        delaySeconds = Math.min(delaySeconds * 2, 60);
        setTimeout(startGateway, wait * 1000);
    };
    write("gateway starting (pid " + child.pid + ")");
    child.on("exit", (code, signal) => endedWith("ended (code " + code + ", signal " + signal + ")"));
    child.on("error", (error) => endedWith("could not start (" + ((error && error.message) || error) + ")"));
}
startGateway();
'@
$launcherSource = $launcherTemplate.Replace("__PORT__", "$Port").Replace("__CORE__", (ConvertTo-JsString $CoreApiUrl)).Replace("__PUBLIC__", (ConvertTo-JsString $PublicUrl)).Replace("__MEDIA_SOURCE__", (ConvertTo-JsString $MediaSourceUrl)).Replace("__MEDIA_HOSTS__", (ConvertTo-JsString $MediaRewriteHosts))
Set-Content -Path $launcher -Value $launcherSource -Encoding ASCII

$ErrorActionPreference = "Stop"
if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
    Write-Host "==> removing the previous task"
    Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
}
# Whatever is left of the previous gateway must be gone before the new one takes the port
$leftovers = Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object {
    $_.CommandLine -and ($_.CommandLine.Contains($launcher) -or $_.CommandLine.Contains($serverScript))
}
foreach ($process in $leftovers) {
    Stop-Process -Id $process.ProcessId -Force -ErrorAction SilentlyContinue
    Write-Host "==> stopped the gateway that was still running (pid $($process.ProcessId))"
}
Start-Sleep -Seconds 2

Write-Host "==> registering the startup task '$TaskName' (SYSTEM)"
$action = New-ScheduledTaskAction -Execute $node -Argument "`"$launcher`"" -WorkingDirectory $gatewayDir
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
# No time limit: the default would stop the gateway after three days. One instance at a time. The restart on
# failure only covers a task that could not be started; the starter above covers a gateway that ends.
$settings = New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -StartWhenAvailable -MultipleInstances IgnoreNew -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Description "Peyrang mobile gateway: /api and /media-proxy for the mobile app" | Out-Null
Start-ScheduledTask -TaskName $TaskName

$ErrorActionPreference = "Continue"

# Asks the gateway on this machine; a proxy configured on the server must not stand in the way.
function Get-GatewayResponse([string]$Path, [int]$TimeoutSec, [string]$Headers = "") {
    try {
        $request = [System.Net.HttpWebRequest]::Create("http://127.0.0.1:$Port$Path")
        $request.Proxy = $null
        $request.Timeout = $TimeoutSec * 1000
        if ($Headers) { foreach ($line in $Headers.Split(";")) { $pair = $line.Split("|"); $request.Headers.Add($pair[0], $pair[1]) } }
        $response = $request.GetResponse()
        $reader = New-Object System.IO.StreamReader($response.GetResponseStream())
        $body = $reader.ReadToEnd()
        $result = @{ StatusCode = [int]$response.StatusCode; ContentType = [string]$response.ContentType; Content = $body }
        $reader.Close()
        $response.Close()
        return $result
    } catch {
        # An answer other than 2xx arrives as an exception; keep its status and body for the report
        $code = 0
        $type = ""
        $text = $_.Exception.Message
        if ($_.Exception.Response) {
            $code = [int]$_.Exception.Response.StatusCode
            $type = [string]$_.Exception.Response.ContentType
            try {
                $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
                $text = $reader.ReadToEnd()
                $reader.Close()
            } catch { }
            $_.Exception.Response.Close()
        }
        return @{ StatusCode = $code; ContentType = $type; Content = $text }
    }
}

Write-Host "==> waiting for http://127.0.0.1:$Port/healthz"
$healthy = $false
for ($attempt = 1; $attempt -le 15; $attempt++) {
    Start-Sleep -Seconds 2
    $response = Get-GatewayResponse "/healthz" 5
    if ($response.StatusCode -eq 200) { $healthy = $true; break }
}
if (-not $healthy) {
    Write-Host "gateway-service.log:"
    $serviceLog = Join-Path $gatewayDir "gateway-service.log"
    if (Test-Path $serviceLog) { Get-Content $serviceLog -Tail 20 | ForEach-Object { Write-Host "  $_" } }
    throw "the gateway did not answer on port $Port - task state: (Get-ScheduledTask -TaskName '$TaskName').State"
}

Write-Host "==> the gateway answers. Core API through it:"
$probe = Get-GatewayResponse "/health" 20
if ($probe.StatusCode -eq 200) {
    Write-Host $probe.Content
} else {
    Write-Host "WARNING: /health gave $($probe.StatusCode): $($probe.Content)"
}
$settings = Get-GatewayResponse "/api/v1/public/site/settings" 20 "X-Company-ID|42f0e459-6095-45bb-aa13-f38126d91d9c"
if ($settings.StatusCode -eq 200 -and $settings.ContentType -like "*json*") {
    Write-Host "OK: /api/v1/public/site/settings -> 200 $($settings.ContentType)"
} else {
    Write-Host "WARNING: /api/v1/public/site/settings -> $($settings.StatusCode) $($settings.ContentType) $($settings.Content)"
    Write-Host "         404 with an empty body means the Core API of this server does not know the route (older than the app);"
    Write-Host "         000 or a timeout means the Core API is not reachable at $CoreApiUrl - is that the right -CoreApiUrl ?"
}
# An image the way the app gets it: the address of the catalog answer, served through /media-proxy
$catalog = Get-GatewayResponse "/api/v1/public/catalog?pageSize=1&culture=fa" 30 "X-Company-ID|42f0e459-6095-45bb-aa13-f38126d91d9c"
$proxied = [regex]::Match($catalog.Content, '/media-proxy\?u=[^"\\]+')
if ($proxied.Success) {
    $image = Get-GatewayResponse $proxied.Value 30
    if ($image.StatusCode -eq 200 -and $image.ContentType -notlike "*html*" -and $image.Content.Length -gt 0) {
        Write-Host "OK: an image of the catalog through /media-proxy -> 200 $($image.ContentType)"
    } else {
        Write-Host "WARNING: the image of the catalog through /media-proxy -> $($image.StatusCode) $($image.ContentType) $($image.Content)"
        Write-Host "         Look at the image addresses Core returns: on another host than 127.0.0.1/localhost -> -MediaRewriteHosts;"
        Write-Host "         not reachable from here as written -> -MediaSourceUrl (the address of MinIO on this machine)."
    }
} else {
    $raw = [regex]::Match($catalog.Content, 'https?://[^"\s]+/barang-public/[^"\s]+')
    if ($raw.Success) {
        Write-Host "WARNING: Core writes image addresses that the gateway does not rewrite ($($raw.Value))."
        Write-Host "         Add the host of that address with -MediaRewriteHosts and run this script again."
    } else {
        Write-Host "NOTE: no image address found in the catalog answer ($($catalog.StatusCode)) - nothing to check for images."
    }
}
Write-Host ("task state: {0}" -f (Get-ScheduledTask -TaskName $TaskName).State)
Write-Host "Done. nginx of this server now has to proxy /api/ and /media-proxy to http://127.0.0.1:$Port (deploy/nginx-gateway.snippet.conf)."
Write-Host "Manage (elevated PowerShell): Start-ScheduledTask / Stop-ScheduledTask -TaskName '$TaskName'; log: $gatewayDir\gateway-service.log"
