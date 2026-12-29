<?php
declare(strict_types=1);

namespace App\Core;

final class Csrf
{
    public static function token(): string
    {
        $t = Session::get('_csrf');
        if (!is_string($t) || strlen($t) < 32) {
            $t = token();
            Session::set('_csrf', $t);
        }
        return $t;
    }

    public static function field(): string
    {
        return '<input type="hidden" name="_token" value="' . h(self::token()) . '">';
    }

    public static function check(string $token): bool
    {
        $t = Session::get('_csrf');
        return is_string($t) && $t !== '' && $token !== '' && hash_equals($t, $token);
    }
}
