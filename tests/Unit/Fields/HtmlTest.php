<?php

use SchoolAid\Nadota\Http\Fields\Enums\FieldType;
use SchoolAid\Nadota\Http\Fields\Html;
use SchoolAid\Nadota\Tests\Models\TestModel;

it('is an html field rendered by the FieldHtml component', function () {
    $field = Html::make('Notes', 'html_notes');

    expect($field)->toBeField()
        ->toHaveFieldAttribute('html_notes')
        ->and($field->getType())->toBe(FieldType::HTML->value)
        ->and($field->getComponent())->toBe('FieldHtml');
});

it('asks the frontend to sanitize by default with no tag whitelist', function () {
    expect(Html::make('Notes', 'html_notes')->toArray(createNadotaRequest())['props'])
        ->toBe(['sanitize' => true, 'allowedTags' => null]);
});

it('can disable sanitization and whitelist tags', function () {
    expect(Html::make('Notes', 'n')->withoutSanitization()->toArray(createNadotaRequest())['props']['sanitize'])->toBeFalse()
        ->and(Html::make('Notes', 'n')->withoutSanitization()->sanitize()->toArray(createNadotaRequest())['props']['sanitize'])->toBeTrue()
        ->and(Html::make('Notes', 'n')->sanitize(false)->toArray(createNadotaRequest())['props']['sanitize'])->toBeFalse()
        ->and(Html::make('Notes', 'n')->allowedTags(['p', 'b'])->toArray(createNadotaRequest())['props']['allowedTags'])->toBe(['p', 'b']);
});

it('resolves the stored markup for display', function () {
    $model = new TestModel();
    $model->description = '<p>Hello <b>world</b></p>';

    expect(Html::make('Notes', 'description')->resolve(createNadotaRequest(), $model, null))->toBe('<p>Hello <b>world</b></p>');
});

it('strips script tags before storing when sanitization is on', function () {
    $field = Html::make('Notes', 'description');

    $stored = $field->resolveForStore(createNadotaRequest(), new TestModel(), null, '<p>ok</p><script>alert(1)</script>');

    expect($stored)->not->toContain('<script');
});

it('keeps the markup intact when sanitization is disabled', function () {
    $field = Html::make('Notes', 'description')->withoutSanitization();

    expect($field->resolveForStore(createNadotaRequest(), new TestModel(), null, '<iframe src="x"></iframe>'))
        ->toBe('<iframe src="x"></iframe>');
});

it('removes event handlers, unsafe urls and code elements but keeps safe markup as sent', function (string $sent, string $stored) {
    expect(Html::make('Notes', 'description')->normalizeInput($sent))->toBe($stored);
})->with([
    'safe markup untouched' => ['<p>Hola <b>señor</b> &amp; €</p><ul><li>a</li></ul>', '<p>Hola <b>señor</b> &amp; €</p><ul><li>a</li></ul>'],
    'event handler' => ['<p onclick="x()">a</p><img src="x" onerror="alert(1)">', '<p>a</p><img src="x">'],
    'javascript url' => ['<a href="javascript:alert(1)">l</a><a href="jav&#x09;ascript:x">m</a><a href="https://x.test/?a=1&amp;b=2">ok</a>', '<a>l</a><a>m</a><a href="https://x.test/?a=1&amp;b=2">ok</a>'],
    'data urls' => ['<img src="data:image/png;base64,AAA"><img src="data:text/html,xx">', '<img src="data:image/png;base64,AAA"><img>'],
    'markup closing the wrapper' => ['</div><script>alert(1)</script><p>after</p>', '<p>after</p>'],
    'svg and comments' => ['<svg><script>alert(1)</script></svg>text<!--[if IE]><script>x</script><![endif]-->', 'text'],
    'style with url' => ['<p style="color:red">x</p><p style="background:url(javascript:x)">y</p>', '<p style="color:red">x</p><p>y</p>'],
    'iframe' => ['<iframe src="javascript:alert(1)" srcdoc="<script>"></iframe>', '<iframe></iframe>'],
    'plain text' => ['1 < 2', '1 < 2'],
]);

it('unwraps tags outside allowedTags', function () {
    expect(Html::make('Notes', 'description')->allowedTags(['p', 'b'])->normalizeInput('<p>a <i>b</i> <b>c</b></p><div>d</div>'))
        ->toBe('<p>a b <b>c</b></p>d');
});
