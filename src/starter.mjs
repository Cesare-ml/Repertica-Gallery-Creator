import {validate} from './contract.mjs';
import {packageProject} from './archive.mjs';

const encode = value => new TextEncoder().encode(JSON.stringify(value, null, 2) + '\n');

// Edit a copy of the active room. Preserve other rooms, every layout, files and
// rights. A change that displaces a work or door must fail before replacing it.
export async function reviseRoom(data, index, lang, {name, width, depth, wall, floor, light}) {
  const space = structuredClone(data.space);
  const preview = structuredClone(data.preview);
  const room = space.sale[index];
  const floorChanged=room.pavimento!==floor,lightChanged=room.luce!==light;
  room.nome[lang] = name;
  Object.assign(room, {larghezzaM:width, profonditaM:depth, pareti:wall, pavimento:floor, luce:light});
  const profile = preview.roomProfiles?.find(p => p.room === index);
  if (profile?.wallColor) profile.wallColor = wall;
  if(profile && floorChanged)delete profile.floorColor;
  if(profile && lightChanged)delete profile.lightColor;
  const issues = validate(space,preview);
  if (issues.length) throw Error(issues.join('\n'));
  const {['manifest.json']: ignored, ...files} = data.files;
  files['space.json'] = encode(space);
  files['preview.json'] = encode(preview);
  return packageProject(data.manifest.slug,files);
}

// Start with an unoccupied model. The optional salon is a separate, removable
// layout. Trial paintings can never enter a reviewed public exhibition.
export async function makeStarter({name, width, depth, wall, floor, light, pictures = []}) {
  const slug = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '') || 'gallery';
  if (pictures.length > 3) throw Error('Maximum 3 pictures');
  const title = {it: name, en: name};
  const room = {
    nome: title, larghezzaM: width, profonditaM: depth, altezzaM: 4,
    pareti: wall, pavimento: floor, luce: light, panca: false, piante: 0
  };
  const space = {tipo:'su-misura', nome:title, descrizione:title, sale:[room]};
  const files = {};
  const items = pictures.map((picture, i) => {
    const id = 'work-' + (i + 1);
    const asset = 'assets/' + id + '.' + picture.extension;
    files[asset] = picture.bytes;
    return {
      id, kind:'painting', title:picture.title, room:0, wall:'back', sample:true,
      widthM:picture.widthM, heightM:picture.heightM, centerHeightM:1.6,
      offsetM: (i - (pictures.length - 1) / 2) * width / pictures.length,
      asset, credit:picture.credit, license:picture.license
    };
  });
  const layouts = items.length ? [{id:'salon', title:name, items}] : [];
  const preview = {version:2, items:[], doors:[], layouts, featureProposals:[]};
  const issues = validate(space, preview);
  if (issues.length) throw Error(issues.join('\n'));
  files['space.json'] = encode(space);
  files['preview.json'] = encode(preview);
  return packageProject(slug, files);
}
