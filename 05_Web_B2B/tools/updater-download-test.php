<?php
// Test runner for Updater::downloadStep(): puts storage/update/test/plan.json (written by `node tools/updater-bad-proxy.js plan …`)
// in place and runs steps until the download is finished or a step reports an error. Run in the app container:
//   docker compose exec -T [-e https_proxy=http://host.docker.internal:18080] app php tools/updater-download-test.php [maxSteps] [--probe] [--status]
//     --probe    run a copy of Updater.php (storage/update/test/UpdaterProbe.php) whose GitHub addresses point at
//                tools/updater-api-stub.js — for the answers the real GitHub cannot be asked to give (the hourly limit used up)
//     --status   only do what the update page does first: Updater::status(true), and print it
// storage/update/source.json and retry.json are removed before the run, so raw.githubusercontent.com is asked first.
require dirname(__DIR__) . '/app/bootstrap.php';

$dir = STORAGE_PATH . '/update';
@mkdir($dir . '/test', 0775, true);
$class = 'App\Core\Updater';
if (in_array('--probe', $argv, true)) {
    $src = (string) file_get_contents(dirname(__DIR__) . '/app/Core/Updater.php');
    $probe = str_replace(['final class Updater', "'https://api.github.com/repos/'", "'https://raw.githubusercontent.com/'"],
        ['final class UpdaterProbe', "'http://host.docker.internal:18081/api/repos/'", "'http://host.docker.internal:18081/raw/'"], $src);
    if ($probe === $src || !str_contains($probe, 'UpdaterProbe')) {
        fwrite(STDERR, "probe could not be made from Updater.php\n");
        exit(1);
    }
    file_put_contents($dir . '/test/UpdaterProbe.php', $probe);
    require $dir . '/test/UpdaterProbe.php';
    $class = 'App\Core\UpdaterProbe';
}
@unlink($dir . '/source.json');
@unlink($dir . '/retry.json');

if (in_array('--status', $argv, true)) {
    $t = microtime(true);
    $s = $class::status(true);
    echo json_encode(['state' => $s['state'], 'message' => $s['message'], 'error' => $s['error'], 'changed' => $s['changed'], 'missing' => $s['missing'], 'seconds' => round(microtime(true) - $t, 1)], JSON_UNESCAPED_UNICODE), "\n";
    exit(0);
}

$plan = json_decode((string) file_get_contents($dir . '/test/plan.json'), true);
if (empty($plan['sha'])) {
    fwrite(STDERR, "no plan: run `node tools/updater-bad-proxy.js plan <file...>` first\n");
    exit(1);
}
file_put_contents($dir . '/plan.json', json_encode($plan));
$max = 1;
foreach (array_slice($argv, 1) as $a) {
    if (ctype_digit($a)) {
        $max = (int) $a;
    }
}
for ($i = 1; $i <= $max; $i++) {
    $t = microtime(true);
    try {
        $r = $class::downloadStep();
    } catch (\Throwable $e) {
        $r = ['exception' => $e->getMessage()];
    }
    $r['step'] = $i;
    $r['seconds'] = round(microtime(true) - $t, 1);
    echo json_encode($r, JSON_UNESCAPED_UNICODE), "\n";
    if (!($r['ok'] ?? false) || !empty($r['finished'])) {
        break;
    }
    usleep(300000);
}
foreach (['retry.json' => 'retry.json', 'source.json' => 'source.json'] as $f => $label) {
    echo $label, ': ', is_file($dir . '/' . $f) ? (string) file_get_contents($dir . '/' . $f) : '(none)', "\n";
}
$left = [];
if (is_dir($dir . '/staging')) {
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir . '/staging', FilesystemIterator::SKIP_DOTS)) as $f) {
        $left[] = substr($f->getPathname(), strlen($dir . '/staging/')) . ' ' . $f->getSize();
    }
}
echo 'staging: ', $left ? "\n  " . implode("\n  ", $left) : '(empty)', "\n";
@unlink($dir . '/plan.json');
