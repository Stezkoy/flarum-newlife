import app from 'flarum/admin/app';
import AppearancePage from 'flarum/admin/components/AppearancePage';
import { extend } from 'flarum/common/extend';
import FooterLinksEditor from './components/FooterLinksEditor';

const EXTENSION_IDS = ['stezkoy-newlife', 'stezkoy-newlife-theme'];
const PREFIX = 'stezkoy-newlife-theme.admin.settings';

const t = (key: string) => app.translator.trans(`${PREFIX}.${key}`, {}, true);

const extensionId = (): string =>
  EXTENSION_IDS.find((id) => (app.data as any).extensions?.[id]) ?? EXTENSION_IDS[0];

const colorSetting = (
  setting: string,
  label: string,
  help: string,
  section: string,
  defaultValue: string
) => ({
  setting,
  type: 'color-preview' as const,
  label,
  help,
  section,
  default: defaultValue,
});

app.initializers.add('stezkoy-newlife-theme', () => {
  // The core Appearance page still owns the colour scheme selector, but the
  // primary/secondary palette belongs to NewLife. Show those fields disabled
  // instead of hiding them with CSS, and say where the real controls live.
  extend(AppearancePage.prototype, 'colorItems', function (this: any, items) {
    items.remove('theme-colors');

    items.add(
      'theme-colors',
      <div className="Form-group AppearancePage-colors-disabled">
        <p className="helpText">
          {app.translator.trans('stezkoy-newlife-theme.admin.appearance.colors_help', {}, true)}
        </p>
        <div className="AppearancePage-colors-input">
          {this.buildSettingComponent({
            type: 'color-preview',
            setting: 'theme_primary_color',
            placeholder: '#aaaaaa',
            ariaLabel: app.translator.trans('core.admin.appearance.colors_primary_label'),
            disabled: true,
          })}
          {this.buildSettingComponent({
            type: 'color-preview',
            setting: 'theme_secondary_color',
            placeholder: '#aaaaaa',
            ariaLabel: app.translator.trans('core.admin.appearance.colors_secondary_label'),
            disabled: true,
          })}
        </div>
      </div>,
      70
    );
  });

  const registry = app.registry.for(extensionId());

  registry.registerTab({ id: 'colors', label: t('tab_colors'), icon: 'fas fa-palette' }, 30);
  registry.registerTab({ id: 'layout', label: t('tab_layout'), icon: 'fas fa-columns' }, 20);
  registry.registerTab({ id: 'components', label: t('tab_components'), icon: 'fas fa-puzzle-piece' }, 10);

  registry.registerSection(
    {
      id: 'newlife-colors-accent',
      label: t('section_accent_label'),
      description: t('section_accent_help'),
      icon: 'fas fa-tint',
      tab: 'colors',
    },
    50
  );

  registry.registerSection(
    {
      id: 'newlife-colors-light',
      label: t('section_light_label'),
      description: t('section_light_help'),
      icon: 'fas fa-sun',
      tab: 'colors',
    },
    40
  );

  registry.registerSection(
    {
      id: 'newlife-colors-dark',
      label: t('section_dark_label'),
      description: t('section_dark_help'),
      icon: 'fas fa-moon',
      tab: 'colors',
    },
    30
  );

  registry.registerSection(
    {
      id: 'newlife-colors-contrast',
      label: t('section_contrast_label'),
      description: t('section_contrast_help'),
      icon: 'fas fa-adjust',
      tab: 'colors',
    },
    20
  );

  registry.registerSection(
    {
      id: 'newlife-layout-shell',
      label: t('section_shell_label'),
      description: t('section_shell_help'),
      icon: 'fas fa-columns',
      tab: 'layout',
    },
    50
  );

  registry.registerSection(
    {
      id: 'newlife-layout-spacing',
      label: t('section_spacing_label'),
      description: t('section_spacing_help'),
      icon: 'fas fa-arrows-alt-v',
      tab: 'layout',
    },
    40
  );

  registry.registerSection(
    {
      id: 'newlife-layout-footer',
      label: t('section_footer_label'),
      description: t('section_footer_help'),
      icon: 'fas fa-link',
      tab: 'layout',
    },
    30
  );

  registry.registerSection(
    {
      id: 'newlife-components-radius',
      label: t('section_radius_label'),
      description: t('section_radius_help'),
      icon: 'fas fa-bezier-curve',
      tab: 'components',
    },
    50
  );

  registry.registerSection(
    {
      id: 'newlife-components-shadow',
      label: t('section_shadow_label'),
      description: t('section_shadow_help'),
      icon: 'fas fa-clone',
      tab: 'components',
    },
    40
  );

  registry.registerSection(
    {
      id: 'newlife-components-hero',
      label: t('section_hero_label'),
      description: t('section_hero_help'),
      icon: 'fas fa-image',
      tab: 'components',
    },
    30
  );

  registry.registerSetting(
    colorSetting('newlife.accent', t('accent_label'), t('accent_help'), 'newlife-colors-accent', '#969696'),
    100
  );

  const lightSection = 'newlife-colors-light';
  const lightSettings: [string, string, string][] = [
    ['newlife.light.bg', 'light_bg', '#f7f7f7'],
    ['newlife.light.bg_deep', 'light_bg_deep', '#ededed'],
    ['newlife.light.surface', 'light_surface', '#ffffff'],
    ['newlife.light.surface2', 'light_surface2', '#ededed'],
    ['newlife.light.text', 'light_text', '#111111'],
    ['newlife.light.muted', 'light_muted', '#808080'],
    ['newlife.light.border', 'light_border', '#e6e6e6'],
  ];

  lightSettings.forEach(([setting, key, value], index) => {
    registry.registerSetting(
      colorSetting(setting, t(`${key}_label`), t(`${key}_help`), lightSection, value),
      100 - index * 10
    );
  });

  const darkSection = 'newlife-colors-dark';
  const darkSettings: [string, string, string][] = [
    ['newlife.dark.bg', 'dark_bg', '#1a1a1a'],
    ['newlife.dark.bg_deep', 'dark_bg_deep', '#141414'],
    ['newlife.dark.surface', 'dark_surface', '#212121'],
    ['newlife.dark.surface2', 'dark_surface2', '#262626'],
    ['newlife.dark.text', 'dark_text', '#dddddd'],
    ['newlife.dark.muted', 'dark_muted', '#999999'],
    ['newlife.dark.border', 'dark_border', '#333333'],
  ];

  darkSettings.forEach(([setting, key, value], index) => {
    registry.registerSetting(
      colorSetting(setting, t(`${key}_label`), t(`${key}_help`), darkSection, value),
      100 - index * 10
    );
  });

  registry.registerSetting(
    colorSetting(
      'newlife.hc.muted_light',
      t('hc_light_label'),
      t('hc_light_help'),
      'newlife-colors-contrast',
      '#555555'
    ),
    100
  );

  registry.registerSetting(
    colorSetting(
      'newlife.hc.muted_dark',
      t('hc_dark_label'),
      t('hc_dark_help'),
      'newlife-colors-contrast',
      '#d0d0d0'
    ),
    90
  );

  registry.registerSetting(
    {
      setting: 'newlife.layout.sidebar_width',
      type: 'number',
      label: t('sidebar_width_label'),
      help: t('sidebar_width_help'),
      section: 'newlife-layout-shell',
      min: '240',
      max: '420',
      step: '10',
      default: '300',
    },
    100
  );

  registry.registerSetting(
    {
      setting: 'newlife.layout.left_sidebar_width',
      type: 'number',
      label: t('left_sidebar_width_label'),
      help: t('left_sidebar_width_help'),
      section: 'newlife-layout-shell',
      min: '180',
      max: '360',
      step: '10',
      default: '240',
    },
    95
  );

  registry.registerSetting(
    {
      setting: 'newlife.layout.content_max',
      type: 'number',
      label: t('content_max_label'),
      help: t('content_max_help'),
      section: 'newlife-layout-shell',
      min: '900',
      max: '1600',
      step: '20',
      default: '1100',
    },
    90
  );

  registry.registerSetting(
    {
      setting: 'newlife.layout.content_padding',
      type: 'number',
      label: t('content_padding_label'),
      help: t('content_padding_help'),
      section: 'newlife-layout-spacing',
      min: '15',
      max: '60',
      step: '1',
      default: '24',
    },
    95
  );

  registry.registerSetting(
    {
      setting: 'newlife.layout.sidebar_padding',
      type: 'number',
      label: t('sidebar_padding_label'),
      help: t('sidebar_padding_help'),
      section: 'newlife-layout-spacing',
      min: '8',
      max: '32',
      step: '1',
      default: '16',
    },
    90
  );

  registry.registerSetting(
    {
      setting: 'newlife.layout.left_sidebar_padding',
      type: 'number',
      label: t('left_sidebar_padding_label'),
      help: t('left_sidebar_padding_help'),
      section: 'newlife-layout-spacing',
      min: '0',
      max: '32',
      step: '1',
      default: '16',
    },
    85
  );

  registry.registerSetting(
    {
      setting: 'newlife.layout.tag_gap',
      type: 'number',
      label: t('tag_gap_label'),
      help: t('tag_gap_help'),
      section: 'newlife-layout-spacing',
      min: '0',
      max: '60',
      step: '2',
      default: '20',
    },
    100
  );

  registry.registerSetting(
    {
      setting: 'newlife.layout.radius',
      type: 'number',
      label: t('radius_label'),
      help: t('radius_help'),
      section: 'newlife-components-radius',
      min: '0',
      max: '40',
      step: '1',
      default: '16',
    },
    100
  );

  registry.registerSetting(
    {
      setting: 'newlife.shadow',
      type: 'select',
      label: t('shadow_label'),
      help: t('shadow_help'),
      section: 'newlife-components-shadow',
      options: {
        none: t('shadow_none'),
        soft: t('shadow_soft'),
        strong: t('shadow_strong'),
      },
      default: 'soft',
    },
    100
  );

  registry.registerSetting(
    {
      setting: 'newlife.footer.copyright',
      type: 'text',
      label: t('footer_copyright_label'),
      help: t('footer_copyright_help'),
      section: 'newlife-layout-footer',
      default: '© 2026 NewLife',
    },
    110
  );

  const footerLinksSetting = Object.assign(
    function (this: any) {
      return <FooterLinksEditor stream={this.setting('newlife.footer.links')} />;
    },
    { section: 'newlife-layout-footer' }
  );

  registry.registerSetting(footerLinksSetting, 100);

  registry.registerSetting(
    {
      setting: 'newlife.footer.scroll_buttons',
      type: 'switch',
      label: t('footer_scroll_buttons_label'),
      help: t('footer_scroll_buttons_help'),
      section: 'newlife-layout-footer',
      default: '1',
    },
    95
  );

  registry.registerSetting(
    {
      setting: 'newlife.hero.svg_enabled',
      type: 'switch',
      label: t('hero_svg_enabled_label'),
      help: t('hero_svg_enabled_help'),
      section: 'newlife-components-hero',
      default: '1',
    },
    100
  );

  registry.registerSetting(
    {
      setting: 'newlife.hero.svg',
      type: 'textarea',
      rows: '8',
      label: t('hero_svg_label'),
      help: t('hero_svg_help'),
      section: 'newlife-components-hero',
      default: '',
    },
    90
  );
});
