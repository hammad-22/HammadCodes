// The colors, fonts and text size that pages from the disk start out with. A
// page that chooses its own keeps them. No DOM.
export const TEXT_SIZES = { largest: ['Lar&gest', 22], larger: ['&Larger', 19], medium: ['&Medium', 16], smaller: ['&Smaller', 14], smallest: ['Sm&allest', 12] };
export const PAGE_FONTS = ['Times New Roman', 'Arial', 'Georgia', 'Tahoma', 'Trebuchet MS', 'Verdana', 'Comic Sans MS'], PLAIN_FONTS = ['Courier New', 'Lucida Console', 'Consolas', 'Menlo'];
export const LOOK = { text: '#000000', back: '#ffffff', link: '#0000ff', hover: '', font: 'Times New Roman', plain: 'Courier New' };
const color = (v) => /^#[0-9a-f]{6}$/.test(v);
export const isLook = (v) => !!v && typeof v === 'object' && color(v.text) && color(v.back) && color(v.link) && (v.hover === '' || color(v.hover)) && PAGE_FONTS.includes(v.font) && PLAIN_FONTS.includes(v.plain);
/** A style sheet that goes before those of the page. */
export const lookRules = (look, size) => `html{color:${look.text};background:${look.back};font-family:"${look.font}",serif;font-size:${TEXT_SIZES[size][1]}px}a:link,a:visited{color:${look.link}}${look.hover ? `a:hover{color:${look.hover}}` : ''}pre,code,kbd,samp,tt{font-family:"${look.plain}",monospace}`;
