<?php

namespace Stezkoy\NewLife;

use Flarum\Extend;
use Flarum\Frontend\Document;
use Flarum\Settings\SettingsRepositoryInterface;

$themeStyle = function (Document $document): void {
    $settings = resolve(SettingsRepositoryInterface::class);

    $color = static function (string $key, string $default) use ($settings): string {
        $value = (string) $settings->get($key, $default);

        return preg_match('/^#[0-9a-fA-F]{6}$/', $value) ? $value : $default;
    };

    $number = static function (string $key, int $default, int $min, int $max) use ($settings): int {
        $value = (int) $settings->get($key, (string) $default);

        return max($min, min($max, $value));
    };

    $accent = $color('newlife.accent', '#969696');

    [$r, $g, $b] = sscanf($accent, '#%02x%02x%02x');
    $luma = (0.299 * $r + 0.587 * $g + 0.114 * $b) / 255;
    $contrast = $luma > 0.62 ? '#111111' : '#ffffff';

    $shadow = (string) $settings->get('newlife.shadow', 'soft');
    $shadowStyles = [
        'none' => ['none', 'none', 'none', 'none'],
        'soft' => [
            '0 4px 10px rgba(0, 0, 0, 0.08)',
            '0 2px 5px rgba(0, 0, 0, 0.06)',
            '0 4px 10px rgba(0, 0, 0, 0.35)',
            '0 2px 5px rgba(0, 0, 0, 0.25)',
        ],
        'strong' => [
            '0 10px 28px rgba(0, 0, 0, 0.16)',
            '0 6px 16px rgba(0, 0, 0, 0.12)',
            '0 10px 28px rgba(0, 0, 0, 0.55)',
            '0 6px 16px rgba(0, 0, 0, 0.42)',
        ],
    ];
    $shadow = isset($shadowStyles[$shadow]) ? $shadowStyles[$shadow] : $shadowStyles['soft'];

    $radius = $number('newlife.layout.radius', 16, 0, 40);
    $sidebarWidth = $number('newlife.layout.sidebar_width', 300, 240, 420);
    $sidebarPadding = $number('newlife.layout.sidebar_padding', 16, 8, 32);
    $leftSidebarWidth = $number('newlife.layout.left_sidebar_width', 240, 180, 360);
    $leftSidebarPadding = $number('newlife.layout.left_sidebar_padding', 16, 0, 32);
    $contentPadding = $number('newlife.layout.content_padding', 24, 15, 60);
    $contentMax = $number('newlife.layout.content_max', 1100, 900, 1600);
    $tagGap = $number('newlife.layout.tag_gap', 20, 0, 60);

    $style = ':root{';
    $style .= '--newlife-accent:'.$accent.';';
    $style .= '--newlife-accent-contrast:'.$contrast.';';

    foreach (['bg', 'bg_deep', 'surface', 'surface2', 'text', 'muted', 'border'] as $part) {
        $default = [
            'bg' => '#f7f7f7',
            'bg_deep' => '#ededed',
            'surface' => '#ffffff',
            'surface2' => '#ededed',
            'text' => '#111111',
            'muted' => '#808080',
            'border' => '#e6e6e6',
        ][$part];

        $style .= '--newlife-'.str_replace('_', '-', $part).'-light:'.$color('newlife.light.'.$part, $default).';';
    }

    $darkDefaults = [
        'bg' => '#1a1a1a',
        'bg_deep' => '#141414',
        'surface' => '#212121',
        'surface2' => '#262626',
        'text' => '#dddddd',
        'muted' => '#999999',
        'border' => '#333333',
    ];

    foreach ($darkDefaults as $part => $default) {
        $style .= '--newlife-'.str_replace('_', '-', $part).'-dark:'.$color('newlife.dark.'.$part, $default).';';
    }

    $style .= '--newlife-hc-muted-light:'.$color('newlife.hc.muted_light', '#555555').';';
    $style .= '--newlife-hc-muted-dark:'.$color('newlife.hc.muted_dark', '#d0d0d0').';';
    $style .= '--newlife-radius:'.$radius.'px;';
    $style .= '--newlife-sidebar-width:'.$sidebarWidth.'px;';
    $style .= '--newlife-sidebar-padding:'.$sidebarPadding.'px;';
    $style .= '--newlife-left-sidebar-width:'.$leftSidebarWidth.'px;';
    $style .= '--newlife-left-sidebar-padding:'.$leftSidebarPadding.'px;';
    $style .= '--newlife-content-padding:'.$contentPadding.'px;';
    $style .= '--newlife-content-max:'.$contentMax.'px;';
    $style .= '--newlife-tag-gap:'.$tagGap.'px;';
    $style .= '--newlife-shadow-light:'.$shadow[0].';';
    $style .= '--newlife-shadow-sm-light:'.$shadow[1].';';
    $style .= '--newlife-shadow-dark:'.$shadow[2].';';
    $style .= '--newlife-shadow-sm-dark:'.$shadow[3].';';
    $style .= '}';

    $document->head[] = '<style>'.$style.'</style>';
};

$defaultHeroSvg = <<<'SVG'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 340" fill="none">
  <defs>
    <linearGradient id="nlHeroBubble" x1="160" y1="40" x2="470" y2="300" gradientUnits="userSpaceOnUse">
      <stop stop-color="currentColor" stop-opacity=".3"/>
      <stop offset="1" stop-color="currentColor" stop-opacity=".04"/>
    </linearGradient>
  </defs>
  <path d="M170 48h250c30 0 54 24 54 54v190l-86-66H170c-30 0-54-24-54-54V102c0-30 24-54 54-54Z" fill="url(#nlHeroBubble)" stroke="currentColor" stroke-opacity=".34"/>
  <path d="M388 226l86 66v-66z" fill="currentColor" opacity=".14"/>
  <text x="292" y="200" text-anchor="middle" font-family="Nunito, Arial, sans-serif" font-size="168" font-weight="800" fill="currentColor" opacity=".36">NL</text>
  <circle cx="446" cy="90" r="5" fill="currentColor" opacity=".3"/>
  <circle cx="456" cy="120" r="3" fill="currentColor" opacity=".22"/>
  <circle cx="436" cy="146" r="2" fill="currentColor" opacity=".16"/>
</svg>
SVG;

return [
    (new Extend\Frontend('forum'))
        ->js(__DIR__.'/js/dist/forum.js')
        ->css(__DIR__.'/less/forum.less')
        ->content($themeStyle),

    (new Extend\Frontend('admin'))
        ->js(__DIR__.'/js/dist/admin.js')
        ->css(__DIR__.'/less/admin.less')
        ->content($themeStyle),

    new Extend\Locales(__DIR__.'/locale'),

    (new Extend\Settings())
        ->default('newlife.accent', '#969696')
        ->default('newlife.light.bg', '#f7f7f7')
        ->default('newlife.light.bg_deep', '#ededed')
        ->default('newlife.light.surface', '#ffffff')
        ->default('newlife.light.surface2', '#ededed')
        ->default('newlife.light.text', '#111111')
        ->default('newlife.light.muted', '#808080')
        ->default('newlife.light.border', '#e6e6e6')
        ->default('newlife.dark.bg', '#1a1a1a')
        ->default('newlife.dark.bg_deep', '#141414')
        ->default('newlife.dark.surface', '#212121')
        ->default('newlife.dark.surface2', '#262626')
        ->default('newlife.dark.text', '#dddddd')
        ->default('newlife.dark.muted', '#999999')
        ->default('newlife.dark.border', '#333333')
        ->default('newlife.hc.muted_light', '#555555')
        ->default('newlife.hc.muted_dark', '#d0d0d0')
        ->default('newlife.layout.radius', '16')
        ->default('newlife.layout.sidebar_width', '300')
        ->default('newlife.layout.sidebar_padding', '16')
        ->default('newlife.layout.left_sidebar_width', '240')
        ->default('newlife.layout.left_sidebar_padding', '16')
        ->default('newlife.layout.content_padding', '24')
        ->default('newlife.layout.content_max', '1100')
        ->default('newlife.layout.tag_gap', '20')
        ->default('newlife.shadow', 'soft')
        ->default('newlife.hero.svg_enabled', true)
        ->default('newlife.hero.svg', $defaultHeroSvg)
        ->default('newlife.footer.copyright', '© 2026 NewLife')
        ->default('newlife.footer.scroll_buttons', true)
        ->serializeToForum('newlifeAccent', 'newlife.accent')
        ->serializeToForum('newlifeHeroSvg', 'newlife.hero.svg')
        ->serializeToForum('newlifeHeroSvgEnabled', 'newlife.hero.svg_enabled', 'boolval')
        ->serializeToForum('newlifeFooterCopyright', 'newlife.footer.copyright')
        ->serializeToForum('newlifeFooterLinks', 'newlife.footer.links')
        ->serializeToForum('newlifeFooterScrollButtons', 'newlife.footer.scroll_buttons', 'boolval'),
];
