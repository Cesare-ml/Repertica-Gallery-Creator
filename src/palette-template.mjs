// SPDX-License-Identifier: MIT
const hex = /^#[0-9a-f]{6}$/i;
// Only colour and room options can be shared. No text, assets or remote URLs.
export function readTemplate(hash) {
  const found = /^#atelier=([0-9a-fA-F]{6})\.([1-9][0-9]|100)\.([1-3])\.(legno-chiaro|legno-scuro|pietra|cemento)\.(calda|neutra)$/.exec(hash);
  if (!found) return null;
  const [,color, strength,count,floor,light]=found;
  return {color:'#'+color.toLowerCase(),strength:Number(strength)/100,count:Number(count),floor,light};
}

export function templateHash({color,strength,count,floor,light}) {
  const hash = ['#atelier='+color.slice(1).toLowerCase(),Math.round(strength*100),count,floor,light].join('.');
  if (!hex.test(color) || !readTemplate(hash)) throw Error('Invalid template');
  return hash;
}
export const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low,n));
export const colorCode = rgb => '#' + rgb.map(c => Math.round(clamp(c,0,255)).toString(16).padStart(2,'0')).join('');

export function tint(color, strength) {
  if (!hex.test(color) || !Number.isFinite(strength)) throw Error('Invalid swatch');
  return colorCode(color.slice(1).match(/../g).map((part,i) =>
    parseInt(part,16)*clamp(strength) + [249,246,236][i]*(1-clamp(strength))));
}

// Generate the same v2 room model for the preview and the download.
// Never include the source image, the visitor's message or a trial layout.
export function roomsFromColor({ color, strength, count, floor, light }) {
  if (!Number.isInteger(count) || count < 1 || count > 3 ||
      !['legno-chiaro','legno-scuro','pietra','cemento'].includes(floor) ||
      !['calda','neutra'].includes(light) || !(strength >= 0 && strength <= 1)) throw Error('Invalid room options');
  const rooms = [
    [{it:'Soglia',en:'Threshold'},10,8,1],
    [{it:'Riflesso',en:'Reflection'},8,7,.55],
    [{it:'Luce',en:'Light'},7,6,.22]
  ];
  const sale = rooms.slice(0,count).map(([nome,larghezzaM,profonditaM,ratio]) => ({
    nome, larghezzaM, profonditaM, altezzaM:4, pareti:tint(color,strength*ratio),
    pavimento:floor, luce:light, panca:false, piante:0
  }));
  const doors = sale.slice(1).map((_,i) => ({
    id:'passage-'+(i+1), widthM:2.4, heightM:3,
    from:{room:i,wall:'back',offsetM:0}, to:{room:i+1,wall:'front',offsetM:0}
  }));
  return {
    space: {tipo:'su-misura', nome:{it:'Atelier '+color, en:'Atelier '+color},
      descrizione:{it:'Studio di colore per una mostra',en:'Colour study for an exhibition'}, sale},
    preview: {version:2, items:[], doors, layouts:[{id:'salon',title:'Atelier',items:[]}], featureProposals:[]}
  };
}
