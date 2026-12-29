<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Allow-list based HTML cleaner for rich-text fields (no external dependency).
 * Anything not explicitly allowed is removed, so stored markup can be echoed safely.
 */
final class Sanitize
{
    private const DROP_WITH_CONTENT = ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'option', 'link', 'meta', 'base', 'applet', 'canvas', 'audio', 'video', 'source', 'map', 'area', 'frame', 'frameset', 'noscript', 'template', 'math'];
    private const ALLOWED = [
        'p' => ['class', 'lang', 'dir'], 'div' => ['class', 'lang', 'dir'], 'span' => ['class', 'lang', 'dir'], 'bdi' => ['class', 'lang', 'dir'],
        'br' => [], 'hr' => [], 'wbr' => [],
        'strong' => [], 'b' => [], 'em' => [], 'i' => [], 'u' => [], 's' => [], 'small' => [], 'sub' => [], 'sup' => [], 'mark' => [], 'abbr' => ['title'], 'code' => [], 'pre' => [], 'kbd' => [],
        'h2' => ['class'], 'h3' => ['class'], 'h4' => ['class'], 'h5' => [], 'h6' => [],
        'ul' => [], 'ol' => ['start'], 'li' => [], 'blockquote' => ['cite'], 'figure' => ['class'], 'figcaption' => [],
        'a' => ['href', 'title', 'target', 'rel', 'class', 'lang', 'dir', 'data-kb-jump', 'aria-controls', 'id'],
        'img' => ['src', 'alt', 'width', 'height', 'class'],
        'table' => [], 'thead' => [], 'tbody' => [], 'tfoot' => [], 'tr' => [], 'th' => ['colspan', 'rowspan'], 'td' => ['colspan', 'rowspan'],
    ];
    private const INLINE_ONLY = ['a', 'b', 'strong', 'em', 'i', 'u', 's', 'span', 'bdi', 'br', 'small', 'sub', 'sup', 'code', 'wbr'];

    public static function html(string $html, string $profile = 'content'): string
    {
        $html = trim((string) $html);
        if ($html === '') {
            return '';
        }
        if ($profile === 'text') {
            return self::text($html);
        }
        if (!str_contains($html, '<')) {
            return self::cleanTextEntities($html);
        }
        $internal = libxml_use_internal_errors(true);
        $dom = new \DOMDocument();
        $ok = $dom->loadHTML('<meta charset="utf-8"><div id="__barang_root">' . $html . '</div>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD | LIBXML_NOWARNING);
        libxml_clear_errors();
        libxml_use_internal_errors($internal);
        if (!$ok) {
            return self::text($html);
        }
        $root = $dom->getElementById('__barang_root');
        if (!$root) {
            return self::text($html);
        }
        self::walk($root, $profile === 'inline');
        $out = '';
        foreach ($root->childNodes as $child) {
            $out .= $dom->saveHTML($child);
        }
        $out = trim(preg_replace('~<(br|hr|img)\s*/>~i', '<$1>', $out) ?? '');
        return $out;
    }

    public static function text(string $html): string
    {
        $t = html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        return self::cleanTextEntities($t);
    }

    private static function walk(\DOMNode $node, bool $inlineOnly): void
    {
        // iterate over a copy: children may be removed/unwrapped
        foreach (iterator_to_array($node->childNodes) as $child) {
            if (!$child instanceof \DOMElement) {
                continue;
            }
            $tag = strtolower($child->tagName);
            if (in_array($tag, self::DROP_WITH_CONTENT, true) || ($inlineOnly && !in_array($tag, self::INLINE_ONLY, true)) || $tag === 'svg') {
                if (isset(self::ALLOWED[$tag]) || ($inlineOnly && isset(self::ALLOWED[$tag]))) {
                    self::unwrap($child); // allowed elsewhere but not in this profile → keep the text
                } else {
                    $child->parentNode?->removeChild($child);
                }
                continue;
            }
            if (!isset(self::ALLOWED[$tag])) {
                self::unwrap($child); // unknown but harmless container → keep children
                continue;
            }
            self::filterAttributes($child, $tag);
            self::walk($child, $inlineOnly);
        }
    }

    private static function unwrap(\DOMElement $el): void
    {
        self::walk($el, false);
        while ($el->firstChild) {
            $el->parentNode?->insertBefore($el->firstChild, $el);
        }
        $el->parentNode?->removeChild($el);
    }

    private static function filterAttributes(\DOMElement $el, string $tag): void
    {
        $allowed = self::ALLOWED[$tag];
        foreach (iterator_to_array($el->attributes) as $attr) {
            $name = strtolower($attr->name);
            $value = $attr->value;
            if (!in_array($name, $allowed, true) || str_starts_with($name, 'on')) {
                $el->removeAttributeNode($attr);
                continue;
            }
            if ($name === 'href' || $name === 'src' || $name === 'cite') {
                if (!self::safeUrl($value, $name === 'src')) {
                    $el->removeAttributeNode($attr);
                    continue;
                }
                $el->setAttribute($name, $value);
            } elseif ($name === 'target') {
                $el->setAttribute('target', '_blank');
                $el->setAttribute('rel', 'noopener noreferrer');
            } elseif ($name === 'class') {
                $tokens = array_filter(preg_split('/\s+/', $value) ?: [], static fn ($c): bool => (bool) preg_match('/^[A-Za-z0-9_-]{1,40}$/', $c));
                $classes = implode(' ', array_slice($tokens, 0, 12));
                if ($classes === '') {
                    $el->removeAttributeNode($attr);
                } else {
                    $el->setAttribute('class', $classes);
                }
            } elseif ($name === 'lang') {
                $el->setAttribute('lang', preg_match('/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/', $value) ? $value : 'fa');
            } elseif ($name === 'dir') {
                $el->setAttribute('dir', in_array($value, ['rtl', 'ltr', 'auto'], true) ? $value : 'auto');
            } elseif ($name === 'id' || $name === 'data-kb-jump' || $name === 'aria-controls') {
                if (!preg_match('/^[A-Za-z][A-Za-z0-9_-]{0,79}$/', $value)) {
                    $el->removeAttributeNode($attr);
                }
            } elseif (in_array($name, ['width', 'height', 'colspan', 'rowspan', 'start'], true)) {
                $el->setAttribute($name, (string) (int) $value);
            }
        }
        if ($tag === 'a' && $el->getAttribute('target') === '_blank' && stripos($el->getAttribute('rel'), 'noopener') === false) {
            $el->setAttribute('rel', trim($el->getAttribute('rel') . ' noopener noreferrer'));
        }
    }

    public static function safeUrl(string $url, bool $allowMedia = false): bool
    {
        $url = trim(html_entity_decode($url, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        if ($url === '' || preg_match('/[\s\x00-\x1f<>"]/', $url)) {
            return false;
        }
        if (str_starts_with($url, '#') || str_starts_with($url, '/') || preg_match('#^[a-z0-9._-]+(/[^\s]*)?$#i', $url) && !str_contains($url, ':')) {
            return true;
        }
        if (preg_match('#^(https?:|mailto:|tel:)#i', $url)) {
            return true;
        }
        if ($allowMedia && preg_match('#^data:image/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$#i', $url)) {
            return true;
        }
        return false;
    }

    private static function cleanTextEntities(string $t): string
    {
        return trim(preg_replace('/\s+/u', ' ', $t) ?? $t);
    }
}
