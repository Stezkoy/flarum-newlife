import app from 'flarum/admin/app';
import Component, { type ComponentAttrs } from 'flarum/common/Component';
import type Mithril from 'mithril';
import type Stream from 'flarum/common/utils/Stream';

const PREFIX = 'stezkoy-newlife-theme.admin.settings';
const t = (key: string) => app.translator.trans(`${PREFIX}.${key}`, {}, true);

interface IFooterLinksEditorAttrs extends ComponentAttrs {
  stream: Stream<string>;
}

interface FooterLinkRow {
  id: number;
  label: string;
  url: string;
}

let nextRowId = 1;

export default class FooterLinksEditor extends Component<IFooterLinksEditorAttrs> {
  protected rows: FooterLinkRow[] = [];

  oninit(vnode: Mithril.Vnode<IFooterLinksEditorAttrs, this>) {
    super.oninit(vnode);
    this.rows = this.parse(vnode.attrs.stream());
  }

  parse(raw: string): FooterLinkRow[] {
    if (raw) {
      try {
        const parsed = JSON.parse(raw);

        if (Array.isArray(parsed)) {
          return parsed
            .filter((link) => link && typeof link.label === 'string' && typeof link.url === 'string')
            .map((link) => ({ id: nextRowId++, label: link.label, url: link.url }));
        }
      } catch {
        // Fall back to the locale-aware default rows.
      }
    }

    return this.defaultRows();
  }

  defaultRows(): FooterLinkRow[] {
    return [
      {
        id: nextRowId++,
        label: t('footer_links_default_discussions'),
        url: '/',
      },
      {
        id: nextRowId++,
        label: t('footer_links_default_tags'),
        url: '/tags',
      },
    ];
  }

  save(): void {
    this.attrs.stream(JSON.stringify(this.rows.map(({ label, url }) => ({ label, url }))));
  }

  addRow(): void {
    this.rows.push({ id: nextRowId++, label: '', url: '' });
    this.save();
    m.redraw();
  }

  removeRow(index: number): void {
    this.rows.splice(index, 1);
    this.save();
    m.redraw();
  }

  view() {
    return (
      <div className="Form-group NewLife-footerLinksEditor">
        <label>{t('footer_links_label')}</label>
        <p className="helpText">{t('footer_links_help')}</p>

        <div className="NewLife-footerLinksRows">
          {this.rows.map((row, index) => (
            <div className="NewLife-footerLinksRow" key={row.id}>
              <input
                className="FormControl"
                type="text"
                value={row.label}
                placeholder={t('footer_links_name_placeholder')}
                oninput={(event: InputEvent) => {
                  row.label = (event.target as HTMLInputElement).value;
                  this.save();
                }}
              />
              <input
                className="FormControl"
                type="text"
                value={row.url}
                placeholder={t('footer_links_url_placeholder')}
                oninput={(event: InputEvent) => {
                  row.url = (event.target as HTMLInputElement).value;
                  this.save();
                }}
              />
              <button
                type="button"
                className="Button Button--icon NewLife-footerLinksRemove"
                title={t('footer_links_remove')}
                aria-label={t('footer_links_remove')}
                onclick={() => this.removeRow(index)}
              >
                <i className="icon fas fa-trash" aria-hidden="true" />
              </button>
            </div>
          ))}

          {!this.rows.length && <p className="helpText NewLife-footerLinksEmpty">{t('footer_links_empty')}</p>}
        </div>

        <button type="button" className="Button NewLife-footerLinksAdd" onclick={() => this.addRow()}>
          <i className="icon fas fa-plus" aria-hidden="true" />
          {t('footer_links_add')}
        </button>
      </div>
    );
  }
}
