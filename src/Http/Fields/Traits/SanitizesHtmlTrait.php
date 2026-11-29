<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

use DOMAttr;
use DOMDocument;
use DOMElement;
use DOMNode;

/**
 * Server-side sanitization for the HTML fields (Html, RichText) while `sanitize` is on (the default).
 *
 * Conservative and without dependencies (PHP's DOM extension):
 * - elements that run code or plugins (script, style, object, embed, applet, form controls, svg,
 *   math, ...) are removed with their content; an iframe (a video embed) is kept with a checked
 *   http(s) `src` and without `srcdoc`;
 * - with allowedTags(), any other element outside the list is unwrapped (its text is kept);
 * - event handler attributes (`on*`), `srcdoc` and `style` values with `expression(`, `url(` or
 *   `javascript:` are removed;
 * - URL attributes (href, src, ...) keep only http(s), mailto, tel, relative URLs and, for `src`,
 *   `data:image/(png|gif|jpeg|webp)`.
 *
 * Markup with nothing to remove is returned exactly as sent. It is not a full HTML policy engine:
 * a field that needs one should run its own (withoutSanitization() + a fill/resolve hook).
 *
 * The using class has `bool $sanitize` and `?array $allowedTags`.
 */
trait SanitizesHtmlTrait
{
    /**
     * @var array<int, string>
     */
    protected static array $blockedHtmlTags = [
        'script', 'style', 'frame', 'frameset', 'object', 'embed', 'applet', 'base', 'link',
        'meta', 'noscript', 'template', 'form', 'input', 'button', 'textarea', 'select', 'option',
        'svg', 'math',
    ];

    /**
     * @var array<int, string>
     */
    protected static array $urlHtmlAttributes = [
        'href', 'src', 'action', 'formaction', 'xlink:href', 'background', 'poster', 'cite', 'longdesc', 'lowsrc', 'dynsrc',
    ];

    /**
     * Sanitize the submitted markup before validation, so the rules and whatever stores the value
     * see the clean one.
     */
    public function normalizeInput(mixed $value): mixed
    {
        return $this->sanitizeHtml($value);
    }

    public function resolveForStore(\Illuminate\Http\Request $request, \Illuminate\Database\Eloquent\Model $model, ?\SchoolAid\Nadota\Contracts\ResourceInterface $resource, $value): mixed
    {
        return parent::resolveForStore($request, $model, $resource, $this->sanitizeHtml($value));
    }

    public function resolveForUpdate(\Illuminate\Http\Request $request, \Illuminate\Database\Eloquent\Model $model, ?\SchoolAid\Nadota\Contracts\ResourceInterface $resource, $value): mixed
    {
        return parent::resolveForUpdate($request, $model, $resource, $this->sanitizeHtml($value));
    }

    protected function sanitizeHtml(mixed $value): mixed
    {
        if (!$this->sanitize || !is_string($value) || !str_contains($value, '<')) {
            return $value;
        }

        $document = new DOMDocument();
        $previous = libxml_use_internal_errors(true);

        try {
            $loaded = $document->loadHTML(
                '<?xml encoding="UTF-8"><div>' . $value . '</div>',
                LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD | LIBXML_NONET
            );
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previous);
        }

        $root = $loaded ? $this->htmlRootElement($document) : null;

        if ($root === null) {
            // Unreadable markup: keep only its text
            return htmlspecialchars(strip_tags($value), ENT_QUOTES | ENT_HTML5, 'UTF-8', false);
        }

        // Markup that closes the wrapper (`</div><script>`) leaves nodes after it: they are
        // sanitized with the rest
        $changed = false;
        while ($root->nextSibling !== null) {
            $root->appendChild($root->nextSibling);
            $changed = true;
        }

        if (!$this->sanitizeHtmlChildren($root) && !$changed) {
            return $value;
        }

        $html = '';
        foreach ($root->childNodes as $child) {
            $html .= $document->saveHTML($child);
        }

        return $html;
    }

    private function htmlRootElement(DOMDocument $document): ?DOMElement
    {
        foreach ($document->childNodes as $node) {
            if ($node instanceof DOMElement) {
                return $node;
            }
        }

        return null;
    }

    /**
     * Sanitize the children of a node in place. Returns whether anything was changed.
     */
    private function sanitizeHtmlChildren(DOMNode $node): bool
    {
        $changed = false;
        $allowed = $this->allowedTags !== null ? array_map('strtolower', $this->allowedTags) : null;

        foreach (iterator_to_array($node->childNodes) as $child) {
            if ($child instanceof DOMElement) {
                $tag = strtolower($child->nodeName);

                if (in_array($tag, static::$blockedHtmlTags, true)) {
                    $node->removeChild($child);
                    $changed = true;
                    continue;
                }

                $changed = $this->sanitizeHtmlAttributes($child) || $changed;
                $changed = $this->sanitizeHtmlChildren($child) || $changed;

                if ($allowed !== null && !in_array($tag, $allowed, true)) {
                    while ($child->firstChild !== null) {
                        $node->insertBefore($child->firstChild, $child);
                    }
                    $node->removeChild($child);
                    $changed = true;
                }
            } elseif ($child->nodeType === XML_COMMENT_NODE || $child->nodeType === XML_PI_NODE) {
                // Conditional comments run markup in old browsers
                $node->removeChild($child);
                $changed = true;
            }
        }

        return $changed;
    }

    private function sanitizeHtmlAttributes(DOMElement $element): bool
    {
        $changed = false;

        /** @var DOMAttr $attribute */
        foreach (iterator_to_array($element->attributes) as $attribute) {
            $name = strtolower($attribute->nodeName);
            $value = (string) $attribute->nodeValue;

            $unsafe = str_starts_with($name, 'on')
                || $name === 'srcdoc'
                || ($name === 'style' && preg_match('/expression\s*\(|url\s*\(|javascript:/i', $value))
                || (in_array($name, static::$urlHtmlAttributes, true) && !$this->isSafeHtmlUrl($value, $name === 'src'));

            if ($unsafe) {
                $element->removeAttributeNode($attribute);
                $changed = true;
            }
        }

        return $changed;
    }

    private function isSafeHtmlUrl(string $url, bool $allowImageData): bool
    {
        // Browsers ignore control characters and spaces inside the scheme (`java\tscript:`)
        $normalized = strtolower(preg_replace('/[\x00-\x20\x7F]+/', '', html_entity_decode($url, ENT_QUOTES | ENT_HTML5, 'UTF-8')));

        if (!preg_match('/^([a-z][a-z0-9+.\-]*):/', $normalized, $match)) {
            return true; // relative URL, fragment or query
        }

        if (in_array($match[1], ['http', 'https', 'mailto', 'tel'], true)) {
            return true;
        }

        return $allowImageData && preg_match('#^data:image/(png|gif|jpe?g|webp)[;,]#', $normalized) === 1;
    }
}
