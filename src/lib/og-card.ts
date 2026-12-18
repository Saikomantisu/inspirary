// Builds the share image (Open Graph card) for a site page as a Satori element tree.
// The layout mirrors the detail page: brand and text on the left, the screenshot in the
// folder-tab frame on the right. Kept free of Astro imports so tests can run it directly.

export const ogCardSize = { width: 1200, height: 630 } as const;

const colors = {
  paper: '#f7f8f5',
  ink: '#18242d',
  muted: '#52616d',
  accent: '#005d57',
  accentSoft: '#e3efeb',
  line: '#dbe1da',
  forest: '#073e39',
  white: '#ffffff',
};

// Category label colours, taken from the cards on the site-wide share image.
const categoryTints: Record<string, string> = {
  'components-and-patterns': '#cebef0',
  'full-websites': '#f7a98a',
  'app-interfaces': '#f7a98a',
  assets: '#e2f49b',
  'section-galleries': '#bae2d6',
};

export function categoryTint(categoryId: string) {
  return categoryTints[categoryId] ?? colors.accentSoft;
}

const textWidth = 490;

// Satori can't shrink text to fit, so pick the largest size whose estimated width fits one line.
// Instrument Sans Bold averages about 0.56em per character; names that still don't fit wrap to two lines.
export function nameFontSize(name: string) {
  const sizes = [76, 68, 60, 52];
  return sizes.find((size) => name.length * size * 0.56 <= textWidth) ?? sizes.at(-1)!;
}

export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

type Style = Record<string, string | number>;
export interface OgNode {
  type: string;
  props: { style?: Style; children?: OgChild | OgChild[]; [key: string]: unknown };
}
type OgChild = OgNode | string;

const el = (type: string, style: Style, children?: OgChild | OgChild[], props: Record<string, unknown> = {}): OgNode =>
  ({ type, props: { ...props, style, children } });

export interface OgCardInput {
  name: string;
  summary?: string;
  categoryId: string;
  categoryName: string;
  domain: string;
  logo: string;
  // Data URI of the screenshot, already cropped to the frame's 1920:1270 shape.
  screenshot?: string;
}

const frame = { left: 592, right: 64, padding: 14, tab: 44 };
export const screenshotSize = {
  width: ogCardSize.width - frame.left - frame.right - frame.padding * 2,
  height: Math.round((ogCardSize.width - frame.left - frame.right - frame.padding * 2) * 1270 / 1920),
};

export function buildOgCard({ name, summary, categoryId, categoryName, domain, logo, screenshot }: OgCardInput): OgNode {
  const frameWidth = ogCardSize.width - frame.left - frame.right;
  const bodyHeight = screenshotSize.height + frame.padding * 2;
  const top = Math.round((ogCardSize.height - frame.tab - bodyHeight) / 2);
  const nameSize = nameFontSize(name);

  const preview = screenshot
    ? el('img', { width: screenshotSize.width, height: screenshotSize.height, borderRadius: 10 }, undefined,
      { src: screenshot, width: screenshotSize.width, height: screenshotSize.height })
    : el('div', {
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      width: screenshotSize.width, height: screenshotSize.height, borderRadius: 10, background: colors.white,
    }, [
      el('div', { display: 'flex', fontSize: 170, fontWeight: 700, color: colors.forest, lineHeight: 1 }, name.charAt(0).toUpperCase()),
      el('div', { display: 'flex', marginTop: 40, fontFamily: 'JetBrains Mono', fontSize: 16, fontWeight: 700, color: colors.muted }, 'Preview coming soon'),
    ]);

  // The tab: a rounded label with a slanted right edge, like .domain on the detail page.
  const tab = el('div', { display: 'flex', position: 'absolute', left: 0, top: 0, height: frame.tab + 1 }, [
    el('div', {
      display: 'flex', alignItems: 'center', height: frame.tab + 1, paddingLeft: 20, paddingRight: 20, paddingTop: 6,
      background: colors.accentSoft, borderTopLeftRadius: 12, color: colors.accent, fontSize: 21, fontWeight: 600,
      maxWidth: frameWidth - 120, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
    }, domain),
    el('svg', { display: 'flex' }, el('path', {}, undefined, { d: `M0 0H2L24 ${frame.tab + 1}H0Z`, fill: colors.accentSoft }),
      { width: 24, height: frame.tab + 1, viewBox: `0 0 24 ${frame.tab + 1}` }),
  ]);

  const folder = el('div', {
    display: 'flex', position: 'absolute', left: frame.left, top, width: frameWidth, height: frame.tab + bodyHeight + 2,
  }, [
    tab,
    el('div', {
      // Satori sizes boxes without their padding, so take it off here.
      display: 'flex', position: 'absolute', left: 0, top: frame.tab,
      width: frameWidth - frame.padding * 2, height: bodyHeight - frame.padding * 2, padding: frame.padding, background: colors.accentSoft, borderRadius: 20, borderTopLeftRadius: 0,
      boxShadow: `0 2px 0 ${colors.line}`,
    }, preview),
  ]);

  const brand = el('div', { display: 'flex', alignItems: 'center', position: 'absolute', left: 64, top: 58 }, [
    el('img', { width: 39, height: 39 }, undefined, { src: logo, width: 39, height: 39 }),
    el('div', { display: 'flex', marginLeft: 9, fontSize: 30, fontWeight: 700, color: colors.ink }, 'Inspirary'),
  ]);

  const text = el('div', { display: 'flex', flexDirection: 'column', position: 'absolute', left: 64, top: 196, width: textWidth }, [
    el('div', { display: 'flex' }, el('div', {
      display: 'flex', alignItems: 'center', height: 36, paddingLeft: 14, paddingRight: 14, borderRadius: 10,
      background: categoryTint(categoryId), color: colors.ink, fontFamily: 'JetBrains Mono', fontSize: 16, fontWeight: 700,
    }, categoryName.toUpperCase())),
    el('div', {
      display: 'block', marginTop: 24, fontSize: nameSize, fontWeight: 700, lineHeight: 1.08, color: colors.ink,
      letterSpacing: '-0.01em', lineClamp: 2,
    }, name),
    ...(summary ? [el('div', {
      display: 'block', marginTop: 14, fontSize: 28, lineHeight: 1.36, color: colors.muted, lineClamp: 2,
    }, capitalize(summary))] : []),
  ]);

  return el('div', {
    display: 'flex', position: 'relative', width: ogCardSize.width, height: ogCardSize.height,
    background: colors.paper, fontFamily: 'Instrument Sans',
  }, [brand, text, folder]);
}
