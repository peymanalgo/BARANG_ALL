<?php
// Finds unbalanced brackets in a PHP file (run inside the container: php tools/brackets.php <file>)
$s = file_get_contents($argv[1]);
$tokens = token_get_all($s);
$stack = [];
$pairs = [')' => '(', ']' => '[', '}' => '{'];
$line = 1;
foreach ($tokens as $t) {
    if (is_array($t)) {
        $line = $t[2];
        continue;
    }
    if (in_array($t, ['(', '[', '{'], true)) {
        $stack[] = [$t, $line];
    } elseif (isset($pairs[$t])) {
        $o = array_pop($stack);
        if (!$o || $o[0] !== $pairs[$t]) {
            echo "mismatch: '$t' at line $line, expected closer for '{$o[0]}' opened at line {$o[1]}\n";
            exit(1);
        }
    }
}
echo $stack ? "unclosed: " . json_encode(array_slice($stack, -5)) . "\n" : "balanced\n";
