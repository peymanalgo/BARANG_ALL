<?php
declare(strict_types=1);

namespace App\Core;

/** HTTP error with a status code (404, 403 …) and an optional machine readable kind ("csrf"). */
class HttpException extends \RuntimeException
{
    public function __construct(public readonly int $status, string $message = '', public readonly string $kind = '')
    {
        parent::__construct($message);
    }

    public static function statusOf(\Throwable $e): int
    {
        return $e instanceof self ? $e->status : 500;
    }

    public static function abort(int $status, string $message = '', string $kind = ''): never
    {
        throw new self($status, $message, $kind);
    }
}
