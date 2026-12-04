import app from 'flarum/forum/app';
import { extend } from 'flarum/common/extend';
import Button from 'flarum/common/components/Button';
import Dropdown from 'flarum/common/components/Dropdown';
import Page from 'flarum/common/components/Page';
import DiscussionHero from 'flarum/forum/components/DiscussionHero';
import DiscussionPage from 'flarum/forum/components/DiscussionPage';
import Footer from 'flarum/forum/components/Footer';
import Tooltip from 'flarum/common/components/Tooltip';

let currentDiscussionPage: any = null;
let programmaticScrollUntil = 0;
let positionTimer: number | null = null;
let pendingPosition: { startNumber: number; endNumber: number } | null = null;
let scrubberDragging = false;

/** Flarum stores switches as "1"/"", but serializers may hand us a real bool. */
function booleanAttribute(name: string, fallback: boolean): boolean {
  const value = app.forum.attribute(name) as unknown;

  if (value === undefined || value === null) return fallback;
  if (typeof value === 'boolean') return value;

  return !['0', '', 'false'].includes(String(value).toLowerCase());
}

interface VisiblePosts {
  startNumber: number | null;
  endNumber: number | null;
}

/**
 * The visible post numbers inside the fixed content window. Core calculates
 * these against the document viewport, which never scrolls in NewLife.
 */
function visiblePostNumbers(container: HTMLElement, postStream: HTMLElement): VisiblePosts {
  const viewportTop = container.getBoundingClientRect().top;
  const viewportHeight = container.clientHeight;
  const viewportBottom = viewportTop + viewportHeight;

  let startNumber: number | null = null;
  let endNumber: number | null = null;

  postStream.querySelectorAll<HTMLElement>('.PostStream-item[data-number]').forEach((item) => {
    const rect = item.getBoundingClientRect();

    if (rect.bottom <= viewportTop || rect.top >= viewportBottom) return;

    const height = rect.height || 1;
    const number = parseInt(item.dataset.number || '0', 10);

    if (!number) return;

    const visibleTop = Math.max(0, viewportTop - rect.top);
    const visibleHeight = Math.max(0, Math.min(height, viewportBottom - rect.top) - visibleTop);

    if (startNumber === null && (visibleTop / height < 0.75 || visibleHeight / viewportHeight > 0.25)) {
      startNumber = number;
    }

    if (rect.top + height <= viewportBottom) endNumber = number;
  });

  return { startNumber, endNumber };
}

/**
 * Send the visible position to DiscussionPage so it can update the URL and
 * save the read marker. This is the core method, called with the internal
 * window's numbers instead of the document's.
 */
function queueDiscussionPosition(startNumber: number | null, endNumber: number | null): void {
  if (!currentDiscussionPage || !startNumber) return;
  if (Date.now() < programmaticScrollUntil) return;

  pendingPosition = { startNumber, endNumber: endNumber || startNumber };

  if (positionTimer !== null) return;

  positionTimer = window.setTimeout(() => {
    positionTimer = null;

    const page = currentDiscussionPage;
    const position = pendingPosition;
    pendingPosition = null;

    if (!page || !position) return;
    if (!page.element || !document.contains(page.element as Node)) return;
    if (typeof page.positionChanged === 'function') {
      page.positionChanged(position.startNumber, position.endNumber);
      // The save response refreshes the model after positionChanged's own
      // redraw, so read the unread count once more when it has landed.
      window.setTimeout(updateScrubberDom, 600);
    }
  }, 160);
}

function updateDiscussionPositionNow(): void {
  const container = fixedContentScroller();
  const postStream = document.querySelector('.PostStream') as HTMLElement | null;

  if (!container || !postStream || !currentDiscussionPage) return;

  const { startNumber, endNumber } = visiblePostNumbers(container, postStream);

  if (startNumber && typeof currentDiscussionPage.positionChanged === 'function') {
    currentDiscussionPage.positionChanged(startNumber, endNumber || startNumber);
    window.setTimeout(updateScrubberDom, 600);
  }
}

function scrollContentToPostNumber(number: number, instant = false): boolean {
  const container = fixedContentScroller();
  const item = document.querySelector<HTMLElement>(`.PostStream-item[data-number="${number}"]`);

  if (!container || !item) return false;

  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
  const top = container.scrollTop + item.getBoundingClientRect().top - container.getBoundingClientRect().top;

  programmaticScrollUntil = Date.now() + (instant ? 120 : 900);

  if (instant) {
    container.scrollTop = Math.max(0, Math.min(maxScroll, top));
  } else {
    container.scrollTo({ top: Math.max(0, Math.min(maxScroll, top)), behavior: 'smooth' });
  }

  return true;
}

/**
 * A route like /d/28-slug/16 asks core to open the discussion at post 16.
 * Core then scrolls the document, so NewLife has to repeat that scroll on the
 * fixed content window once the target post has rendered.
 */
function scrollToRoutedPost(page: any): void {
  const rawNear = m.route.param('near');
  const near = rawNear === 'reply' ? 0 : parseInt(rawNear || '', 10) || 0;

  if (!near || near <= 1) return;
  if (!fixedContentScroller()) return;

  const startedAt = Date.now();
  let attempts = 0;
  let checks = 0;
  let interacted = false;

  const onInteract = () => {
    interacted = true;
  };

  const stopWatching = () => {
    window.removeEventListener('wheel', onInteract);
    window.removeEventListener('touchstart', onInteract);
    window.removeEventListener('keydown', onInteract);
  };

  // Still on the same discussion page? Core may rewrite the URL (dropping the
  // near segment) before the stream has rendered, so compare the page object
  // rather than the path.
  const stillHere = () => currentDiscussionPage === page && !!document.querySelector('.DiscussionPage');

  window.addEventListener('wheel', onInteract, { passive: true, once: true });
  window.addEventListener('touchstart', onInteract, { passive: true, once: true });
  window.addEventListener('keydown', onInteract, { once: true });

  const settle = () => {
    if (!stillHere() || interacted || checks >= 4) {
      stopWatching();
      return;
    }

    checks += 1;
    scrollContentToPostNumber(near, true);
    window.setTimeout(settle, 350);
  };

  const place = () => {
    if (!stillHere()) {
      stopWatching();
      return;
    }

    if (scrollContentToPostNumber(near, true)) {
      window.setTimeout(() => {
        if (!interacted) updateDiscussionPositionNow();
      }, 80);
      window.setTimeout(settle, 400);
      return;
    }

    if (++attempts < 80 && Date.now() - startedAt < 9000) {
      window.setTimeout(place, 100);
    } else {
      stopWatching();
    }
  };

  window.setTimeout(place, 0);
}

function heroDecorationSvg(): string | null {
  if (!booleanAttribute('newlifeHeroSvgEnabled', true)) return null;

  const raw = String(app.forum.attribute('newlifeHeroSvg') || '');
  const match = raw.match(/<svg[\s\S]*?<\/svg>/i);

  return match ? match[0] : null;
}

interface FooterLink {
  label: string;
  url: string;
}

function footerLinks(): FooterLink[] {
  const raw = String(app.forum.attribute('newlifeFooterLinks') || '');

  if (raw) {
    try {
      const parsed = JSON.parse(raw);

      if (Array.isArray(parsed)) {
        return parsed
          .filter((link) => link && typeof link.label === 'string' && typeof link.url === 'string')
          .map((link) => ({ label: link.label.trim(), url: link.url.trim() }))
          .filter((link) => link.label && link.url && /^(https?:\/\/|\/|#|mailto:)/i.test(link.url));
      }
    } catch {
      // Fall through to the locale-aware defaults.
    }
  }

  return [
    {
      label: app.translator.trans('stezkoy-newlife-theme.forum.all_discussions', {}, true),
      url: app.route('index'),
    },
    {
      label: app.translator.trans('stezkoy-newlife-theme.forum.tags', {}, true),
      url: app.routes.tags ? app.route('tags') : '/tags',
    },
  ];
}

/**
 * On tablet/desktop the footer is fixed, so the content window and composer use
 * --nl-footer-height as their bottom offset. Links can wrap into several rows;
 * mirror the real footer height into the variable instead of assuming 48px.
 */
function syncFooterHeight(): void {
  const root = document.documentElement;

  if (window.innerWidth < 768) {
    root.style.removeProperty('--nl-footer-height');
    return;
  }

  const footer = document.querySelector<HTMLElement>('.App-footer, #footer');

  if (!footer || getComputedStyle(footer).display === 'none') {
    root.style.removeProperty('--nl-footer-height');
    return;
  }

  const height = Math.ceil(footer.getBoundingClientRect().height);

  if (height > 0) {
    root.style.setProperty('--nl-footer-height', `${height}px`);
  }
}

/**
 * The shell scrolls `.App-content` on tablet/desktop and the document on
 * phones. Return the fixed window only when it really owns the scrollbar.
 */
function fixedContentScroller(): HTMLElement | null {
  const container = document.querySelector<HTMLElement>('.App-content');

  if (!container) return null;
  if (!/(auto|scroll)/.test(getComputedStyle(container).overflowY)) return null;
  if (container.scrollHeight <= container.clientHeight + 1) return null;

  return container;
}

function scrollPage(direction: 'up' | 'down'): void {
  const container = fixedContentScroller();
  const behavior: ScrollBehavior = 'smooth';

  if (container) {
    container.scrollTo({
      top: direction === 'up' ? 0 : container.scrollHeight,
      behavior,
    });

    return;
  }

  window.scrollTo({
    top: direction === 'up' ? 0 : document.documentElement.scrollHeight,
    behavior,
  });
}

/** Wiki contents links use document anchors; move the real scroll window. */
function scrollToHashTarget(hash: string): boolean {
  const id = hash.replace(/^#/, '');
  const target = id ? document.getElementById(id) : null;

  if (!target) return false;

  const container = fixedContentScroller();

  if (container) {
    const top = container.scrollTop + target.getBoundingClientRect().top - container.getBoundingClientRect().top - 12;

    container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  } else {
    const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height-phone')) || 0;
    const top = window.scrollY + target.getBoundingClientRect().top - header - 12;

    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  history.replaceState(null, '', hash);

  return true;
}

function openDiscussions(): void {
  const list = app.discussions;

  if (list.hasItems() || list.isLoading()) {
    app.pane?.enable();
    app.pane?.show();
    return;
  }

  // A discussion opened directly has no index list in memory. Load the same
  // default list the index would show, then reveal the pane.
  list
    .refreshParams(
      {
        ...app.search.state.params(),
        sort: undefined,
        q: undefined,
        filter: {},
      },
      1
    )
    .then(() => {
      app.pane?.enable();
      app.pane?.show();
      m.redraw();
    })
    .catch(() => {});
}

/**
 * Flarum's post stream and scrubber are wired to the document scrollbar. The
 * NewLife shell scrolls `.App-content` instead, so update the scrubber DOM
 * from the post positions inside that container.
 *
 * PostStreamScrubber is loaded in a lazy core chunk, so extending its class
 * from the theme bundle would happen before the class exists. Working with the
 * rendered DOM avoids that timing problem.
 */
function updateScrubberDom(): void {
  const container = fixedContentScroller();
  const postStream = document.querySelector('.PostStream') as HTMLElement | null;
  const scrubber = document.querySelector('.Scrubber') as HTMLElement | null;

  if (!container || !postStream || !scrubber || scrubberDragging || scrubber.classList.contains('dragging')) return;

  const countEl = scrubber.querySelector('.Scrubber-count');
  const scrollbar = scrubber.querySelector('.Scrubber-scrollbar') as HTMLElement | null;
  const count = parseInt(countEl?.textContent || '0', 10) || 1;
  const stream = (app.current as any)?.get?.('stream');
  const discussion = (app.current as any)?.get?.('discussion');
  const { startNumber, endNumber } = visiblePostNumbers(container, postStream);

  const viewportTop = container.getBoundingClientRect().top;
  const viewportHeight = container.clientHeight;
  const items = postStream.querySelectorAll<HTMLElement>('.PostStream-item[data-index]');

  let visible = 0;
  let indexFromViewport: number | null = null;

  items.forEach((item) => {
    const rect = item.getBoundingClientRect();
    if (rect.bottom < viewportTop) return;
    if (rect.top > viewportTop + viewportHeight) return;

    const height = rect.height || 1;
    const visibleTop = Math.max(0, viewportTop - rect.top);
    const visibleBottom = Math.min(height, viewportTop + viewportHeight - rect.top);
    const visiblePost = Math.max(0, visibleBottom - visibleTop);

    if (indexFromViewport === null) {
      indexFromViewport = parseFloat(item.dataset.index || '0') + visibleTop / height;
    }

    if (visiblePost > 0) visible += visiblePost / height;
  });

  // Keep the index fractional for the bar. Rounding it here makes the bar jump
  // from post to post instead of following the scroll smoothly.
  const scrubberIndex = Math.min(count, Math.max(1, (indexFromViewport ?? count - 1) + 1));
  const displayIndex = Math.floor(scrubberIndex);
  const visiblePosts = Math.max(1, Math.min(count, visible));

  // Keep the component state in sync as well: a redraw would otherwise write
  // the old stream values back over the DOM.
  if (stream) {
    stream.index = scrubberIndex;
    stream.visible = visiblePosts;
  }

  const trackHeight = scrollbar?.offsetHeight || 1;
  const minPercentVisible = Math.min(100, (50 / trackHeight) * 100);
  const percentPerVisiblePost = Math.max(100 / count, minPercentVisible / visiblePosts);
  const handlePercent = percentPerVisiblePost * visiblePosts;
  const fillsTrack = count === visiblePosts || handlePercent > 100 - 1e-9;
  const percentPerPost = fillsTrack ? 0 : (100 - handlePercent) / (count - visiblePosts);
  const before = Math.max(0, percentPerPost * Math.min(scrubberIndex - 1, count - visiblePosts));
  const handle = Math.min(100 - before, percentPerVisiblePost * visiblePosts);
  const after = 100 - before - handle;

  // The scrubber is rendered twice (the visible sidebar card and a compact
  // title-control copy), so update every instance.
  document.querySelectorAll('.Scrubber-index').forEach((el) => {
    el.textContent = String(Math.max(1, displayIndex));
  });

  [['Scrubber-before', before], ['Scrubber-handle', handle], ['Scrubber-after', after]].forEach(([part, height]) => {
    const el = scrubber.querySelector('.' + part) as HTMLElement | null;
    if (el) el.style.height = `${height}%`;
  });

  // The unread band and its label are rendered by core from the document
  // position. Move them with the internal scroll too, otherwise the band stays
  // at the top until the next redraw.
  const unreadEl = scrubber.querySelector('.Scrubber-unread') as HTMLElement | null;

  if (discussion && unreadEl) {
    const unreadCount = typeof discussion.unreadCount === 'function' ? discussion.unreadCount() : 0;
    const unreadPercent = count ? Math.min(count - scrubberIndex, unreadCount) / count : 0;

    unreadEl.style.top = `${100 - unreadPercent * 100}%`;
    unreadEl.style.height = `${unreadPercent * 100}%`;
    unreadEl.style.opacity = unreadPercent > 0 ? '1' : '0';

    if (unreadEl.dataset.newlifeUnread !== String(unreadCount)) {
      unreadEl.dataset.newlifeUnread = String(unreadCount);

      const label = app.translator.trans('core.forum.post_scrubber.unread_text', { count: unreadCount }, true);

      if (typeof label === 'string') unreadEl.textContent = label;
    }
  }

  queueDiscussionPosition(startNumber, endNumber);

  // Core normally loads the next/previous page from its document-scroll
  // listener. Trigger the same loading from the internal scroll container.
  if (stream && !stream.pagesLoading) {
    const distanceToBottom = container.scrollHeight - container.scrollTop - container.clientHeight;

    if (distanceToBottom < 500 && stream.visibleEnd < stream.count()) {
      stream.loadNext();
      setTimeout(updateScrubberDom, 700);
    } else if (container.scrollTop < 100 && stream.visibleStart > 0) {
      stream.loadPrevious();
      setTimeout(updateScrubberDom, 700);
    }
  }
}

/**
 * Scroll the content window to a post by its 1-based scrubber index.
 */
/**
 * On phones core owns `stream.index` from the document scroll, but the
 * scrubber text and handle are only painted by core's own component listener,
 * which does not always fire after the scroll stops. Mirror the current stream
 * values into the scrubber DOM so the header keeps the correct post number.
 */
function paintScrubberFromStream(): void {
  const stream = (app.current as any)?.get?.('stream');
  const scrubber = document.querySelector<HTMLElement>('.Scrubber');

  if (!stream || !scrubber) return;

  const count = Math.max(1, Number(stream.count()) || 1);
  const index = Math.max(1, Math.min(count, Number(stream.index) || 1));
  const visible = Math.max(1, Math.min(count, Number(stream.visible) || 1));

  document.querySelectorAll('.Scrubber-index').forEach((el) => {
    el.textContent = String(Math.floor(index));
  });

  const scrollbar = scrubber.querySelector<HTMLElement>('.Scrubber-scrollbar');
  const trackHeight = scrollbar?.offsetHeight || 1;
  const minPercentVisible = Math.min(100, (50 / trackHeight) * 100);
  const percentPerVisiblePost = Math.max(100 / count, minPercentVisible / visible);
  const handlePercent = percentPerVisiblePost * visible;
  const fillsTrack = count === visible || handlePercent > 100 - 1e-9;
  const percentPerPost = fillsTrack ? 0 : (100 - handlePercent) / (count - visible);
  const before = Math.max(0, percentPerPost * Math.min(index - 1, count - visible));
  const handle = Math.min(100 - before, percentPerVisiblePost * visible);
  const after = 100 - before - handle;

  [['Scrubber-before', before], ['Scrubber-handle', handle], ['Scrubber-after', after]].forEach(([part, height]) => {
    const el = scrubber.querySelector<HTMLElement>('.' + part);
    if (el) el.style.height = `${height}%`;
  });
}

/**
 * Keep the wiki contents cursor on the section currently crossing the top of
 * the content window. The wiki plugin only tracks document scrolling.
 */
function updateWikiTocActive(): void {
  const items = [...document.querySelectorAll<HTMLElement>('.LinkRobinsWiki-toc-item')];

  if (!items.length) return;

  const container = fixedContentScroller();
  const scrollRoot = container ?? window;
  const viewportTop = container ? container.getBoundingClientRect().top : 0;
  let activeHref: string | null = null;

  for (const item of items) {
    const link = item.querySelector<HTMLAnchorElement>('a[href^="#"]');
    const href = link?.getAttribute('href');
    const target = href ? document.getElementById(href.slice(1)) : null;

    if (!href || !target) continue;

    if (target.getBoundingClientRect().top - viewportTop <= 120) {
      activeHref = href;
    } else {
      break;
    }
  }

  if (!activeHref) {
    activeHref = items[0]?.querySelector('a')?.getAttribute('href') ?? null;
  }

  // At the very bottom the final heading may never cross the 120px line.
  if (scrollRoot === window) {
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      activeHref = items[items.length - 1]?.querySelector('a')?.getAttribute('href') ?? activeHref;
    }
  } else if (container && container.scrollTop + container.clientHeight >= container.scrollHeight - 2) {
    activeHref = items[items.length - 1]?.querySelector('a')?.getAttribute('href') ?? activeHref;
  }

  items.forEach((item) => {
    const href = item.querySelector('a')?.getAttribute('href') ?? null;
    item.classList.toggle('is-active', !!activeHref && href === activeHref);
  });
}

let wikiTocFrame: number | null = null;

function scheduleWikiTocActive(): void {
  if (wikiTocFrame !== null) return;

  wikiTocFrame = requestAnimationFrame(() => {
    wikiTocFrame = null;
    updateWikiTocActive();
  });
}

/** Fill the empty blog title control on article pages from its own menu. */
function fillBlogHeaderTitle(): void {
  if (window.innerWidth >= 768 || !document.querySelector('.BlogItemPage')) return;

  const label = document.querySelector<HTMLElement>('.BlogForumNav .App-titleControl .Button-labelText');

  if (!label || label.textContent?.trim()) return;

  const blogLink = [...document.querySelectorAll<HTMLAnchorElement>('.BlogForumNav .sideNav a')].find((a) =>
    /\/blog\/?$/.test(a.getAttribute('href') || '')
  );
  const text = blogLink?.querySelector('.Button-labelText')?.textContent?.trim();

  if (text) label.textContent = text;
}

function scrollContentToPost(index: number, instant = false): void {
  const container = fixedContentScroller();
  const postStream = document.querySelector('.PostStream') as HTMLElement | null;
  const count = parseInt(document.querySelector('.Scrubber .Scrubber-count')?.textContent || '0', 10) || 1;

  if (!container || !postStream) return;

  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
  let top = 0;

  if (index >= count) {
    top = maxScroll;
  } else if (index > 1) {
    const item = postStream.querySelector<HTMLElement>(`.PostStream-item[data-index="${index - 1}"]`);
    if (!item) return;

    const containerTop = container.getBoundingClientRect().top;
    top = container.scrollTop + item.getBoundingClientRect().top - containerTop;
  }

  top = Math.max(0, Math.min(maxScroll, top));
  programmaticScrollUntil = Date.now() + (instant ? 120 : 900);

  if (instant) {
    container.scrollTop = top;
  } else {
    container.scrollTo({ top, behavior: 'smooth' });
  }

  // Re-sync after the scroll has landed so the scrubber, URL and read marker
  // all describe the post the reader actually landed on.
  window.setTimeout(updateScrubberDom, instant ? 160 : 950);
}

app.initializers.add('stezkoy-newlife-theme', () => {
  document.documentElement.classList.add('newlife');

  // Hero badges use core Badge -> Tooltip, and the hero clips overflow so the
  // tooltip disappears behind its top edge. Let tooltips created inside the
  // hero live on <body>; core's Tooltip already supports a container option,
  // Badge just does not pass one.
  const tooltipProto = Tooltip.prototype as any;

  if (!tooltipProto.__newlifeHeroContainer) {
    const originalCreateTooltip = tooltipProto.createTooltip;

    tooltipProto.createTooltip = function (this: any) {
      if (!this.attrs.container && this.childDomNode?.closest?.('.DiscussionHero')) {
        this.attrs.container = 'body';
      }

      return originalCreateTooltip.call(this);
    };

    tooltipProto.__newlifeHeroContainer = true;
  }

  // Keep a reference to the discussion page so the internal scroll can drive
  // its positionChanged() logic (URL + read marker).
  extend(DiscussionPage.prototype, 'show', function (this: any) {
    currentDiscussionPage = this;
    scrollToRoutedPost(this);
  });

  extend(DiscussionPage.prototype, 'oncreate', function (this: any) {
    currentDiscussionPage = this;
  });

  extend(DiscussionPage.prototype, 'onremove', function (this: any) {
    if (currentDiscussionPage === this) currentDiscussionPage = null;
  });

  // Core checks dropdown overflow against the window, but NewLife scrolls the
  // narrower fixed `.App-content`. Without this, a menu near the right edge is
  // clipped by the window / painted under the fixed sidebar.
  extend(Dropdown.prototype, 'oncreate', function (this: any) {
    this.$().on('shown.bs.dropdown', () => {
      const container = document.querySelector('.App-content') as HTMLElement | null;
      const $menu = this.$('.Dropdown-menu');

      if (!container || !$menu.length) return;

      const containerRect = container.getBoundingClientRect();
      const menuRect = ($menu[0] as HTMLElement).getBoundingClientRect();

      if (menuRect.right > containerRect.right - 8) {
        $menu.addClass('Dropdown-menu--right');
      }

      if (menuRect.bottom > containerRect.bottom - 8 && menuRect.top > containerRect.top) {
        $menu.addClass('Dropdown-menu--top');
      }
    });
  });

  // An admin-provided SVG decorates the discussion hero without taking part
  // in the layout or receiving pointer events.
  extend(DiscussionHero.prototype, 'viewItems', (items) => {
    const svg = heroDecorationSvg();

    if (svg) {
      items.add(
        'newlifeHeroDecor',
        <div className="NewLife-heroDecor" aria-hidden="true">
          {m.trust(svg)}
        </div>,
        110
      );
    }
  });

  // The desktop shell scrolls the fixed content window, not the document.
  // Mirror Flarum's "scroll to top on page change" into that container.
  extend(Page.prototype, 'oncreate', function (this: Page) {
    window.setTimeout(fillBlogHeaderTitle, 300);

    if ((this as unknown as { scrollTopOnCreate?: boolean }).scrollTopOnCreate === false) return;

    const windowEl = document.querySelector('.App-content') as HTMLElement | null;
    if (windowEl) windowEl.scrollTop = 0;
  });

  // Keep the discussion scrubber in sync with the internal content scroll.
  // Use event capture so this survives SPA page changes and works even though
  // the scrubber is created in a lazy core chunk.
  let scrubberFrame: number | null = null;
  document.addEventListener(
    'scroll',
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.classList.contains('App-content')) return;
      if (scrubberFrame !== null) return;

      scrubberFrame = requestAnimationFrame(() => {
        scrubberFrame = null;
        updateScrubberDom();
        scheduleWikiTocActive();
      });
    },
    true
  );

  // The fixed content window keeps its 8px scrollbar gutter, but the thumb is
  // transparent until the user scrolls. A short idle delay makes it recede
  // again without shifting the content when it reappears.
  let contentScrollbarTimer: number | null = null;

  document.addEventListener(
    'scroll',
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.classList.contains('App-content')) return;

      target.classList.add('is-scrollbar-active');

      if (contentScrollbarTimer !== null) window.clearTimeout(contentScrollbarTimer);
      contentScrollbarTimer = window.setTimeout(() => {
        contentScrollbarTimer = null;
        document.querySelectorAll<HTMLElement>('.App-content.is-scrollbar-active').forEach((element) => {
          element.classList.remove('is-scrollbar-active');
        });
      }, 1200);
    },
    { passive: true, capture: true }
  );

  // On phones the document scrolls and core updates stream.index, but the
  // scrubber text is only repainted on a redraw. Repaint once the reader
  // stops so the header index does not stay on "1".
  let windowScrubberTimer: number | null = null;
  window.addEventListener(
    'scroll',
    () => {
      scheduleWikiTocActive();

      if (fixedContentScroller() || !document.querySelector('.DiscussionPage')) return;
      if (windowScrubberTimer !== null) clearTimeout(windowScrubberTimer);

      windowScrubberTimer = window.setTimeout(() => {
        windowScrubberTimer = null;
        paintScrubberFromStream();
      }, 120);
    },
    { passive: true }
  );

  setTimeout(updateScrubberDom, 800);
  setTimeout(updateWikiTocActive, 800);

  // Wiki pages render their contents as document anchors. The shell scrolls
  // the content window instead, so drive that window from the same links.
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target as HTMLElement | null;
      const link = target?.closest<HTMLAnchorElement>('.LinkRobinsWiki-toc-link, .LinkRobinsWiki-mobileToc a[href^="#"]');
      const hash = link?.getAttribute('href');

      if (!hash || !hash.startsWith('#')) return;
      if (scrollToHashTarget(hash)) event.preventDefault();
    },
    true
  );

  // Core's scrubber only knows how to scroll the document. Drive the actual
  // content window from the same controls.
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const scrubber = target?.closest('.Scrubber') as HTMLElement | null;
    if (!scrubber || !target) return;

    if (target.closest('.Scrubber-first')) {
      setTimeout(() => scrollContentToPost(1), 30);
      return;
    }

    if (target.closest('.Scrubber-last')) {
      const count = parseInt(scrubber.querySelector('.Scrubber-count')?.textContent || '1', 10) || 1;
      setTimeout(() => scrollContentToPost(count), 30);
      return;
    }

    if (target.closest('.Scrubber-scrollbar')) {
      setTimeout(() => {
        const index = parseInt(scrubber.querySelector('.Scrubber-index')?.textContent || '1', 10) || 1;
        scrollContentToPost(index);
      }, 30);
    }
  });

  document.addEventListener('mousedown', (event) => {
    if ((event.target as HTMLElement | null)?.closest('.Scrubber-handle')) scrubberDragging = true;
  });

  // Let the core scrubber handle the drag itself: it updates the handle size
  // and index without touching the page. Only move the content when the drag
  // ends, which avoids fighting the scrubber on every mousemove.
  document.addEventListener('mouseup', () => {
    if (!scrubberDragging) return;

    const scrubber = document.querySelector('.Scrubber') as HTMLElement | null;
    const index = parseInt(scrubber?.querySelector('.Scrubber-index')?.textContent || '0', 10);

    // Let core's own mouseup handler finish before moving the content. A
    // scrubber drop is a direct jump: animating it lets the handle and the
    // content chase each other, which reads as jitter when the reader drags
    // back and forth quickly.
    window.setTimeout(() => {
      scrubberDragging = false;

      if (index) scrollContentToPost(index, true);
    }, 0);
  });

  // The core pane opens from the left screen edge, which is where NewLife
  // keeps it. This button is a visible way to open it without the hot edge.
  extend(DiscussionPage.prototype, 'sidebarItems', (items) => {
    items.add(
      'newlifeDiscussions',
      <Button
        className="Button NewLife-discussionsButton"
        icon="fas fa-comments"
        onclick={openDiscussions}
      >
        {app.translator.trans('stezkoy-newlife-theme.forum.discussions')}
      </Button>,
      90
    );
  });

  // The core footer is empty unless an extension adds items. NewLife gives the
  // shell its own compact footer bar.
  extend(Footer.prototype, 'items', (items) => {
    const copyright = String(app.forum.attribute('newlifeFooterCopyright') ?? '© 2026 NewLife');

    if (copyright.trim()) {
      items.add('newlifeCopyright', <div className="NewLife-footerCopyright">{copyright}</div>, 100);
    }

    const links = footerLinks();
    const scrollButtons = booleanAttribute('newlifeFooterScrollButtons', true);

    if (links.length || scrollButtons) {
      items.add(
        'newlifeFooter',
        <div className="NewLife-footerMeta">
          {links.length > 0 && (
            <div className="NewLife-footerLinks">
              {links.map((link, index) => {
                const external = /^https?:\/\//i.test(link.url);

                return (
                  <a
                    key={`${link.url}-${index}`}
                    href={link.url}
                    target={external ? '_blank' : undefined}
                    rel={external ? 'noopener noreferrer' : undefined}
                  >
                    {link.label}
                  </a>
                );
              })}
            </div>
          )}

          {scrollButtons && (
            <div className="NewLife-footerScroll">
              <button
                type="button"
                className="NewLife-footerScrollButton"
                aria-label={String(app.translator.trans('stezkoy-newlife-theme.forum.scroll_to_top', {}, true))}
                title={String(app.translator.trans('stezkoy-newlife-theme.forum.scroll_to_top', {}, true))}
                onclick={() => scrollPage('up')}
              >
                <i className="fas fa-arrow-up" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="NewLife-footerScrollButton"
                aria-label={String(app.translator.trans('stezkoy-newlife-theme.forum.scroll_to_bottom', {}, true))}
                title={String(app.translator.trans('stezkoy-newlife-theme.forum.scroll_to_bottom', {}, true))}
                onclick={() => scrollPage('down')}
              >
                <i className="fas fa-arrow-down" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>,
        90
      );
    }
  });

  // Footer height changes when links wrap. Keep the fixed shell offsets in sync.
  extend(Footer.prototype, 'oncreate', function (this: any) {
    const element = this.element as HTMLElement;
    const footer = (element.closest('.App-footer, #footer') as HTMLElement) || element;
    const sync = () => syncFooterHeight();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;

    sync();
    observer?.observe(footer);
    window.addEventListener('resize', sync, { passive: true });

    (element as any).__nlFooterSync = { observer, sync };
  });

  extend(Footer.prototype, 'onremove', function (this: any) {
    const element = this.element as HTMLElement;
    const stored = (element as any).__nlFooterSync;

    stored?.observer?.disconnect();
    if (stored?.sync) window.removeEventListener('resize', stored.sync);

    document.documentElement.style.removeProperty('--nl-footer-height');
  });
});
