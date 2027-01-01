<?php
// Test runner for Updater::downloadStep(): puts storage/update/test/plan.json (written by `node tools/updater-bad-proxy.js plan …`)
// in place and runs steps until the download is finished or a step reports an error. Run in the app container:
//   docker compose exec -T [-e https_proxy=http://host.docker.internal:18080] app php tools/updater-download-test.php [maxSteps]
require dirname(__DIR__) . '/app/bootstrap.php';

use App\Core\Updater;

$dir = STORAGE_PATH . '/update';
@mkdir($dir, 0775, true);
$plan = json_decode((string) file_get_contents($dir . '/test/plan.json'), true);
if (empty($plan['sha'])) {
    fwrite(STDERR, "no plan: run `node tools/updater-bad-proxy.js plan <file...>` first\n");
    exit(1);
}
file_put_contents($dir . '/plan.json', json_encode($plan));
$max = (int) ($argv[1] ?? 1);
for ($i = 1; $i <= $max; $i++) {
    $t = microtime(true);
    try {
        $r = Updater::downloadStep();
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
echo 'retry.json: ', is_file($dir . '/retry.json') ? (string) file_get_contents($dir . '/retry.json') : '(none)', "\n";
$left = [];
if (is_dir($dir . '/staging')) {
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir . '/staging', FilesystemIterator::SKIP_DOTS)) as $f) {
        $left[] = substr($f->getPathname(), strlen($dir . '/staging/')) . ' ' . $f->getSize();
    }
}
echo 'staging: ', $left ? "\n  " . implode("\n  ", $left) : '(empty)', "\n";
@unlink($dir . '/plan.json');
