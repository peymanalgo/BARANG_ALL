<?php
declare(strict_types=1);

namespace App\Core;

/** Languages of the public site and helpers for trilingual values (['fa' => …, 'en' => …, 'es' => …]). */
final class Lang
{
    public const ALL = ['fa', 'en', 'es'];

    public const LABELS = ['fa' => 'فارسی', 'en' => 'English', 'es' => 'Español'];

    public const NAMES = ['fa' => 'FA', 'en' => 'EN', 'es' => 'ES'];

    /** Browser / locale codes used for <html lang>, numbers and dates. */
    public const LOCALES = ['fa' => 'fa_IR', 'en' => 'en_GB', 'es' => 'es_ES'];

    public static function valid(?string $lang): string
    {
        return in_array($lang, self::ALL, true) ? $lang : 'fa';
    }

    public static function isRtl(string $lang): bool
    {
        return $lang === 'fa';
    }

    /** Language of the current public request (?lang=es, stored preference is client-side). */
    public static function current(): string
    {
        return self::valid($_GET['lang'] ?? null);
    }

    /** Value for a language with fallback en → fa → first non-empty (also accepts plain strings and legacy {fa, en} arrays). */
    public static function pick(mixed $value, string $lang = 'fa'): string
    {
        if (!is_array($value)) {
            return $value === null ? '' : (string) $value;
        }
        $lang = self::valid($lang);
        foreach (array_unique([$lang, 'en', 'fa']) as $l) {
            if (isset($value[$l]) && trim((string) $value[$l]) !== '') {
                return (string) $value[$l];
            }
        }
        foreach ($value as $v) {
            if (is_scalar($v) && trim((string) $v) !== '') {
                return (string) $v;
            }
        }
        return '';
    }

    /** Column suffix form: pickCol($row, 'title', 'es') → $row['title_es'] ?: $row['title_en'] ?: $row['title_fa']. */
    public static function pickCol(array $row, string $base, string $lang = 'fa'): string
    {
        $lang = self::valid($lang);
        foreach (array_unique([$lang, 'en', 'fa']) as $l) {
            if (isset($row[$base . '_' . $l]) && trim((string) $row[$base . '_' . $l]) !== '') {
                return (string) $row[$base . '_' . $l];
            }
        }
        return '';
    }

    /** Normalised trilingual array: missing languages fall back to en/fa so every key exists. */
    public static function complete(mixed $value): array
    {
        if (!is_array($value) || !isset($value['fa'])) {
            $v = is_array($value) ? '' : (string) ($value ?? '');
            return ['fa' => $v, 'en' => $v, 'es' => $v];
        }
        $fa = trim((string) ($value['fa'] ?? ''));
        $en = trim((string) ($value['en'] ?? ''));
        $es = trim((string) ($value['es'] ?? ''));
        $en = $en !== '' ? $en : $fa;
        return ['fa' => $fa, 'en' => $en, 'es' => $es !== '' ? $es : $en];
    }
}
