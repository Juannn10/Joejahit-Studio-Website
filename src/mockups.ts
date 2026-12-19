type Drawing = readonly [label: string, art: string];

const ink = '#101a2a';
const pearl = '#c9c2b1';
const path = (d: string, fill: string, stroke = ink, width = 1.6) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const seam = (d: string, color = '#718297') => path(d, 'none', color, 1);
const stitch = (d: string) => `<path d="${d}" fill="none" stroke="#8796a7" stroke-opacity=".65" stroke-width=".85" stroke-dasharray="2 3"/>`;
const panel = (d: string, fill = 'url(#navy)') => path(d, fill);
const pair = (art: string) => `${art}<g transform="translate(440 0) scale(-1 1)">${art}</g>`;
const dot = (x: number, y: number, r = 2.3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${pearl}" stroke="${ink}" stroke-width=".9"/>`;
const dots = (ys: number[], x = 220) => ys.map(y => dot(x, y)).join('');

const defs = `<defs>
  <linearGradient id="navy"><stop stop-color="#1a283b"/><stop offset=".29" stop-color="#344b65"/><stop offset=".53" stop-color="#293d55"/><stop offset="1" stop-color="#152235"/></linearGradient>
  <linearGradient id="sleeve" x2="1" y2="1"><stop stop-color="#465d76"/><stop offset="1" stop-color="#162437"/></linearGradient>
  <linearGradient id="stone" x2="1" y2="1"><stop stop-color="#ded7c8"/><stop offset="1" stop-color="#9b978e"/></linearGradient>
  <pattern id="rib" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#1b293d"/><path d="M1 0v4" stroke="#617287" stroke-opacity=".45"/></pattern>
  <radialGradient id="shadow"><stop stop-color="#122038" stop-opacity=".24"/><stop offset="1" stop-color="#122038" stop-opacity="0"/></radialGradient>
</defs>`;

const neck = () => panel('M190 62Q220 75 250 62Q250 95 220 98Q190 95 190 62Z', '#101b2b')
  + panel('M181 64L191 60Q193 83 220 86Q247 83 249 60L259 64Q252 97 220 99Q188 97 181 64Z', 'url(#rib)')
  + stitch('M187 69Q194 91 220 93Q246 91 253 69');
const collar = (fill = 'url(#sleeve)') => panel('M192 60Q220 71 248 60L254 77Q220 91 186 77Z', '#111c2c')
  + pair(panel('M192 59L177 71L191 109L220 82Q203 75 192 59Z', fill)
    + stitch('M182 72L193 102L213 83'));
const placket = (bottom: number, buttons: number[]) => panel(`M213 82H227V${bottom}H213Z`, '#25384e')
  + stitch(`M216 89V${bottom - 4}M224 89V${bottom - 4}`) + dots(buttons);
const zip = (top: number, bottom: number) => panel(`M214 ${top}H226V${bottom}H214Z`, '#172438')
  + `<path d="M220 ${top}V${bottom}" stroke="${pearl}" stroke-width="2" stroke-dasharray="1 2"/>`
  + panel(`M217 ${top + 9}H223L224 ${top + 22}H216Z`, pearl) + seam(`M219 ${top + 19}h2`, ink);

const patch = (x: number, y: number, w: number, h: number, flap = false) =>
  `<g transform="translate(${x} ${y})">${panel(`M0 0H${w}V${h - 7}L${w - 7} ${h}H7L0 ${h - 7}Z`, '#30455e')
  + stitch(`M3 4V${h - 9}L9 ${h - 3}H${w - 9}L${w - 3} ${h - 9}V4`)
  + (flap ? panel(`M-1 -2H${w + 1}V9L${w / 2} 15L-1 9Z`, 'url(#sleeve)') + dot(w / 2, 8) : seam(`M2 5H${w - 2}`))}</g>`;
const welt = (x: number, y: number, length: number, angle: number) =>
  `<g transform="translate(${x} ${y}) rotate(${angle})">${panel(`M0 0H${length}V9H0Z`, '#152338') + stitch(`M2 7H${length - 2}`)}</g>`;

const teeBlock = (shoulder: number, side: number, base: number, tip: number, cuff: number, raglan = false, extra = '') => {
  const right = 440 - side;
  const outer = `M182 64L${shoulder} 79Q${shoulder - 13} 85 ${tip} ${cuff - 22}L${side - 14} ${cuff}L${side} ${cuff - 21}Q${side + 7} ${base - 57} ${side - 2} ${base}Q220 ${base + 10} ${right + 2} ${base}Q${right - 7} ${base - 57} ${right} ${cuff - 21}L${right + 14} ${cuff}L${440 - tip} ${cuff - 22}Q${453 - shoulder} 85 ${440 - shoulder} 79L258 64Z`;
  const join = raglan ? `M183 66Q${side + 4} 94 ${side} ${cuff - 21}` : `M${shoulder} 79Q${side - 13} 103 ${side} ${cuff - 21}`;
  const sleeve = `M${raglan ? 183 : shoulder} ${raglan ? 66 : 79}${raglan ? `L${shoulder} 79` : ''}Q${shoulder - 13} 85 ${tip} ${cuff - 22}L${side - 14} ${cuff}L${side} ${cuff - 21}${raglan ? `Q${side + 4} 94 183 66` : `Q${side - 13} 103 ${shoulder} 79`}Z`;
  return panel(outer) + pair(panel(sleeve, raglan ? 'url(#stone)' : 'url(#sleeve)') + seam(join, '#182538')
    + stitch(`M${tip + 4} ${cuff - 25}L${side - 11} ${cuff - 5}M${side + 4} ${cuff - 17}Q${side + 12} ${base - 65} ${side + 5} ${base - 13}`))
    + seam(`M${side} ${base - 10}Q220 ${base} ${right} ${base - 10}`)
    + stitch(`M${side} ${base - 6}Q220 ${base + 4} ${right} ${base - 6}`) + extra;
};

const longBlock = (base = 294, width = 132, sleeve = 'url(#sleeve)', hem = false, cuff = 'url(#rib)', round = false) => {
  const right = 440 - width;
  const edge = round ? `Q${width + 25} ${base + 12} 220 ${base + 7}Q${right - 25} ${base + 12} ${right} ${base}` : `Q220 ${base + 7} ${right} ${base}`;
  return pair(panel(`M141 79Q118 81 109 110Q91 158 73 285Q89 296 117 295L143 165L165 108Z`, sleeve)
    + seam('M113 113Q102 175 94 219L84 275') + stitch('M137 153Q124 207 110 278')
    + panel('M74 278Q95 284 120 281L117 299Q93 303 71 294Z', cuff)
    + stitch('M74 290Q96 298 117 294'))
    + panel(`M184 62L141 79Q123 114 ${width + 6} 153Q${width + 9} 207 ${width} ${base}${edge}Q${right - 9} 207 ${right - 6} 153Q317 114 299 79L256 62Z`)
    + pair(stitch(`M144 82Q126 113 ${width + 10} 153Q${width + 13} 224 ${width + 5} ${base - 13}`))
    + (hem ? panel(`M${width + 1} ${base - 15}Q220 ${base - 7} ${right - 1} ${base - 15}L${right} ${base}${edge}Z`, 'url(#rib)')
      : stitch(`M${width + 2} ${base - 7}Q220 ${base + (round ? 12 : 0)} ${right - 2} ${base - 7}`));
};

const shirt = (base: number, buttons: number[], details = '', width = 137) => longBlock(base, width, 'url(#navy)', false, '#2b4058', true)
  + placket(base + 6, buttons) + collar() + pair(dot(107, 290, 1.8)) + details;
const cuffTabs = pair(panel('M76 278L106 282L105 290L75 286Z', '#293d55') + dot(102, 286, 1.7));
const slashPockets = pair(welt(158, 235, 47, 59));
const storm = panel('M206 84H234V313H206Z', '#263a52') + stitch('M210 89V309M230 89V309') + dots([111, 158, 213, 270, 302]);
const hood = panel('M173 85Q168 50 189 29Q220 5 251 29Q272 50 267 85L220 112Z', 'url(#sleeve)')
  + panel('M185 77Q180 49 198 35Q220 19 242 35Q260 49 255 77L220 103Z', '#101b2c')
  + seam('M220 23V30M188 70Q187 44 207 36M252 70Q253 44 233 36');
const hoodFront = pair(panel('M173 77Q192 75 220 103L213 112Q189 94 171 91Z', 'url(#sleeve)')
  + dot(195, 96, 2.5) + path('M195 97Q189 119 193 144', 'none', pearl, 1.6) + seam('M192 140l1 6', '#969085'));
const stand = (tall = false) => panel(`M184 66L188 ${tall ? 42 : 53}Q220 ${tall ? 50 : 60} 252 ${tall ? 42 : 53}L256 66Q245 83 220 86Q195 83 184 66Z`, 'url(#sleeve)')
  + stitch(`M190 ${tall ? 47 : 58}Q220 ${tall ? 55 : 65} 250 ${tall ? 47 : 58}`);

const vest = panel('M177 58L195 53Q202 65 220 69Q238 65 245 53L263 58L282 68Q274 126 302 153L297 296Q220 308 143 296L138 153Q166 126 158 68Z')
  + pair(panel('M158 68L165 65Q176 126 144 158L138 153Q166 126 158 68Z', 'url(#rib)')
    + panel('M177 58L195 53Q201 65 220 69V105Q189 94 177 58Z', 'url(#sleeve)')
    + stitch('M171 70Q179 125 149 159L149 286M185 62Q194 88 214 98')
    + patch(157, 219, 51, 53, true) + welt(163, 144, 40, -3))
  + stitch('M146 290Q220 302 294 290') + zip(101, 298);

const drawings: Record<string, Drawing> = {
  regular: ['Kaos basic', teeBlock(143, 142, 288, 94, 152) + neck()],
  boxy: ['Kaos boxy', teeBlock(127, 126, 255, 78, 158) + neck()],
  oversize: ['Kaos oversize', teeBlock(122, 120, 304, 65, 183) + neck()],
  raglan: ['Kaos raglan', teeBlock(141, 141, 286, 87, 156, true) + neck()],
  longsleeve: ['Kaos lengan panjang', longBlock(286, 139) + neck()],
  polo: ['Polo', teeBlock(143, 141, 288, 93, 157, false,
    pair(panel('M93 135L129 152L127 157L90 141Z', 'url(#rib)') + seam('M93 138L127 154', pearl)))
    + placket(139, [104, 120, 133]) + collar('url(#rib)')],
  pdh: ['Kemeja PDH', shirt(293, [112, 148, 181, 214, 248, 281],
    pair(patch(152, 132, 50, 47, true) + panel('M145 77L181 65L184 74L148 88Z', '#334960') + dot(174, 73, 1.8)))],
  formal: ['Kemeja formal', shirt(299, [111, 146, 182, 218, 254, 290],
    pair(seam('M159 239Q156 268 155 288', '#4a5f78') + seam('M80 288Q96 293 111 291')), 146)],
  kasual: ['Kemeja kasual', shirt(279, [112, 146, 180, 214, 248, 276], patch(239, 135, 47, 45)
    + pair(seam('M148 99Q162 100 180 90', '#51677e') + panel('M75 274L120 278L118 286L73 282Z', 'url(#stone)')))],
  parka: ['Jaket parka', hood + longBlock(318, 128, 'url(#navy)')
    + pair(stitch('M133 206Q165 216 205 211') + patch(147, 232, 55, 52, true) + welt(153, 150, 48, -12))
    + cuffTabs + storm + hoodFront],
  coach: ['Jaket coach', longBlock(279, 133, 'url(#sleeve)', false) + placket(281, [107, 143, 180, 217, 252, 273])
    + collar() + slashPockets + pair(dot(148, 275, 2) + path('M148 276q-8 13 -2 21', 'none', pearl, 1.5))],
  work: ['Jaket work', longBlock(291, 127, 'url(#navy)', false, '#2b4058') + placket(293, [113, 162, 211, 261, 284])
    + collar('url(#stone)') + patch(146, 126, 53, 49, true) + pair(patch(143, 219, 62, 58)) + cuffTabs],
  varsity: ['Jaket varsity', longBlock(285, 132, 'url(#stone)', true) + placket(285, [101, 133, 166, 199, 232, 267])
    + neck() + pair(welt(151, 226, 43, 57) + seam('M74 284Q95 291 118 288', pearl))
    + seam('M134 275Q220 284 306 275', pearl)
    + panel('M256 123H265L269 142L274 123H283L273 156H264Z', pearl)],
  bomber: ['Jaket bomber', longBlock(274, 131, 'url(#sleeve)', true) + stand() + zip(82, 275)
    + pair(welt(154, 220, 49, 50)) + welt(115, 135, 44, 104)
    + seam('M100 174l20 5') + dot(107, 145, 2)],
  harrington: ['Jaket harrington', longBlock(277, 134, 'url(#navy)', true) + stand(true) + zip(58, 278)
    + dots([60, 72], 229) + pair(panel('M146 212L180 234L176 247L140 221Z', 'url(#sleeve)') + dot(161, 230))],
  drill: ['Jaket drill', longBlock(290, 129, 'url(#navy)', false, '#293d55') + zip(79, 293) + collar()
    + pair(panel('M139 118L208 132V147L140 136Z', '#344a62') + welt(149, 140, 53, 9)
      + welt(149, 232, 49, 49) + seam('M137 193L208 200', '#536982')) + cuffTabs],
  hoodie: ['Jaket hoodie', hood + longBlock(285, 132, 'url(#navy)', true)
    + panel('M174 216H266L285 259V274H155V259Z', '#2e435c')
    + pair(seam('M174 219L156 256') + stitch('M177 222L160 259V270')) + stitch('M159 271H281') + hoodFront],
  jersey: ['Jersey', teeBlock(145, 140, 284, 86, 147, true, pair(
    panel('M140 134L153 126Q165 197 152 286L138 284Q148 197 140 134Z', '#182a40')
    + seam('M154 141Q163 194 154 273', '#8d9baa')
    + panel('M88 123L127 142L125 149L84 130Z', '#23364e')))
    + panel('M182 64L192 60L220 79L248 60L258 64L220 103Z', 'url(#rib)')
    + seam('M189 64L220 91L251 64', pearl)
    + panel('M246 122L255 119L264 122V132L255 139L246 132Z', '#bdb7a8') + seam('M251 126h8m-8 4h8', ink)],
  rompi: ['Rompi', vest],
};

export function mockup(model: string): string {
  const [label, art] = Object.hasOwn(drawings, model) ? drawings[model] : drawings.regular;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 360" role="img" aria-label="${label}">${defs}<ellipse cx="220" cy="324" rx="157" ry="17" fill="url(#shadow)"/>${art}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
