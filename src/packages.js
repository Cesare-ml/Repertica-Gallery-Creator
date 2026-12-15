import {inspectArchive, maxPackage, packageProject} from './archive.mjs';
import {MAX_ASSET} from './contract.mjs';
import {makeStarter, reviseRoom} from './starter.mjs';
import {openHangingEditor} from './hanging-editor.js';
import {readTemplate,roomsFromColor} from './palette-template.mjs';
import './package.css';
import {installModels,modelFor,readModel} from './models.mjs';

// Only the self-contained document on Gallery's entry route defaults to
// authoring. Never interpret a fragment as a filename, a URL or executable data.
export const hostedCreator = Boolean(globalThis.__CREATOR_EXAMPLES__) &&
  /^https?:$/.test(location.protocol) && /^\/creator\/(?:index\.html)?$/.test(location.pathname);
const template = readTemplate(location.hash) ??
  (hostedCreator ? readTemplate('#atelier=143a30.68.2.legno-chiaro.calda') : null);
const params=new URLSearchParams(location.search);
const model=modelFor(params.get('model'));
export const templateSlug = model?.slug ?? (template ? 'atelier-'+template.color.slice(1).toLowerCase()+'-'+template.count : null);

async function initialPackage(){
  const {space,preview}=roomsFromColor(template);
  const encode=value=>new TextEncoder().encode(JSON.stringify(value,null,2)+'\n');
  const bytes=await packageProject(templateSlug,{'space.json':encode(space),'preview.json':encode(preview)});
  return {bytes,data:await inspectArchive(bytes)};
}

// The standalone build includes only the explicitly bundled examples.
// Regular local development still reads the user's project directory via Vite.
export function getResource(path, options) {
  const data = globalThis.__CREATOR_EXAMPLES__;
  if (!data) return fetch(path, options);
  return Promise.resolve(Object.hasOwn(data, path)
    ? Response.json(data[path]) : new Response(null, {status: 404}));
}

export function installPackages(openProject) {
  const $ = id => document.getElementById(id);
  const lang = document.documentElement.lang;
  const t = (en, it) => lang === 'it' ? it : en;
  const mount = $('package-tools');
  if (globalThis.__CREATOR_EXAMPLES__) $('open').hidden = true;
  const close = t('Close','Chiudi');
  // Only application labels are templates. Package strings go to textContent.
  mount.innerHTML = `
    <button id="new-room" type="button">${t('+ New room','+ Nuova sala')}</button>
    <button id="read-zip" type="button">${t('Open ZIP','Apri ZIP')}</button>
    <input id="zip-file" type="file" accept=".zip" hidden>
    <button type="button" id="edit-room" hidden>${t('Edit current room','Modifica sala')}</button>
    <button type="button" id="hang-open" aria-haspopup="dialog" hidden>${t('Hang paintings','Disponi quadri')}</button>
    <button type="button" id="save-zip" hidden></button>`;
  const modal = document.createElement('dialog');
  modal.id = 'package-dialog';
  modal.setAttribute('aria-labelledby','package-title');
  modal.innerHTML = `
    <form method="dialog"><button>${close}</button></form>
    <h2 id="package-title"></h2>
    <form id="room-form">
      <label class="wide">${t('Room name','Nome della sala')}<input name="name" required maxlength="40"></label>
      <label>${t('Width (m)','Larghezza (m)')}<input name="width" type="number" step=".01" min="6" max="24" value="10" required></label>
      <label>${t('Depth (m)','Profondità (m)')}<input name="depth" type="number" step=".01" min="5" max="20" value="8" required></label>
      <label>${t('Wall colour','Colore pareti')}<input name="wall" type="color" value="#ece5d7"></label>
      <label>${t('Light','Luce')}<select name="light"><option value="calda">${t('Warm','Calda')}</option><option value="neutra">${t('Neutral','Neutra')}</option></select></label>
      <label class="wide">${t('Floor','Pavimento')}<select name="floor">
        <option value="legno-chiaro">${t('Light wood','Legno chiaro')}</option>
        <option value="legno-scuro">${t('Dark wood','Legno scuro')}</option>
        <option value="pietra">${t('Stone','Pietra')}</option><option value="cemento">${t('Concrete','Cemento')}</option></select></label>
      <label class="wide" id="pictures-label">${t('Trial artworks · up to three images, optional','Opere di prova · fino a tre immagini, facoltative')}
        <input id="pictures" type="file" multiple accept=".png,.jpg,.jpeg,.webp"></label>
      <div id="rights" class="wide" hidden>
        <label>${t('Width per painting (cm)','Larghezza di ogni quadro (cm)')}<input name="cm" type="number" step=".1" min="1" max="150" value="100" required></label>
        <label>${t('Artist / credit','Artista o attribuzione')}<input name="credit" maxlength="300"></label>
        <label>${t('Licence or permission','Licenza o autorizzazione')}<input name="license" maxlength="300"></label>
        <p>${t('Use only authorised images. Original files, including metadata, are saved in the ZIP.','Usa solo immagini autorizzate. Lo ZIP contiene i file originali con i loro metadati.')}</p>
      </div>
      <small class="wide">${t('Local preview only. Save the ZIP to keep the room before leaving.','Anteprima locale. Per conservare la sala, salva lo ZIP prima di uscire.')}</small>
      <button class="wide primary">${t('Preview room','Prova la sala')}</button>
    </form>
    <p id="package-info"></p><p role="alert" id="package-error"></p>
    <button id="accept-zip" class="primary" hidden>${t('Preview this project','Apri in anteprima')}</button>`;
  document.body.append(modal);
  const form = $('room-form'), input = $('zip-file'), accept = $('accept-zip'), save = $('save-zip');
  let current, pending, editing, revision = 0, dirty = false;
  const discard = () => !dirty || confirm(t('Discard unsaved room changes?', 'Scartare le modifiche alla sala non ancora salvate?'));
  const visit=!!model && params.get('visit')==='1';
  const picker=installModels({lang,t,discard,hosted:hostedCreator,initial:model,visit,
    open:async(entry,layout)=>display(await readModel(entry),false,0,layout)});
  const protect = e => { e.preventDefault(); e.returnValue = true; };
  function markDirty(flag) {
    dirty = flag;
    if (flag) window.addEventListener('beforeunload',protect);
    else window.removeEventListener('beforeunload',protect);
  }
  function show(creating) {
    ++revision;
    pending = null;
    $('package-title').textContent = creating ? t('New room','Nuova sala') : t('Review ZIP','Verifica ZIP');
    $('package-error').textContent = '';
    $('package-info').textContent = '';
    form.hidden = !creating;
    accept.hidden = true;
    modal.showModal();
    if (creating) form.elements.namedItem('name').focus();
    return revision;
  }
  modal.addEventListener('close', () => { ++revision; pending = null; });
  function configure(index) {
    editing = index;
    form.reset();
    for(const key of ['width','depth'])form.elements.namedItem(key).readOnly=false;
    $('pictures').onchange();
    $('pictures-label').hidden = editing !== undefined;
    show(true);
    if (editing === undefined) return;
    $('package-title').textContent = t('Edit current room','Modifica sala');
    const room = current.data.space.sale[index];
    const profile = current.data.preview.roomProfiles?.find(p => p.room === index);
    const fixed = current.data.preview.items.some(p=>p.room===index && p.kind==='architecture' && p.asset);
    for (const key of ['width','depth']) form.elements.namedItem(key).readOnly=fixed;
    const values = {name:room.nome[lang], width:room.larghezzaM, depth:room.profonditaM,
      wall:profile?.wallColor ?? room.pareti, floor:room.pavimento, light:room.luce};
    for (const [field, value] of Object.entries(values)) form.elements.namedItem(field).value = value;
    if (profile?.floorColor || profile?.lightColor || profile?.outdoor) {
      $('package-info').textContent = t('The project’s custom materials, lighting or outdoor settings take precedence.',
        'I materiali, le luci o gli esterni personalizzati del progetto hanno la precedenza.');
    }
    if (fixed) $('package-info').textContent=t('Dimensions are fixed to fit the architecture. Panels and furniture keep their own colours.','Le dimensioni sono fisse per mantenere l’architettura allineata. Pannelli e arredi mantengono i propri colori.');
  }
  $('new-room').onclick = () => configure();
  const activeRoom = () => Math.max(0,
    [...$('rooms').children].findIndex(b => b.getAttribute('aria-current') === 'true'));
  $('edit-room').onclick = () => configure(activeRoom());
  $('hang-open').onclick = () => {
    const index = activeRoom();
    openHangingEditor({
      data:current.data, index, lang, t, layoutId:$('layout').value,
      selected:document.querySelector('#art-list [aria-pressed=true]')?.dataset.artId,
      apply:(project,layout) => display(project,true,index,layout)
    });
  };
  $('read-zip').onclick = () => input.click();
  $('pictures').onchange = () => {
    const needed = Boolean($('pictures').files.length);
    $('rights').hidden = !needed;
    for (const field of $('rights').querySelectorAll('input')) {
      field.required = needed;
      field.disabled = !needed;
    }
  };
  const report = e => { $('package-error').textContent = e.message; };
  async function display({bytes, data}, modified=false, room, layout, initial=false) {
    if (room === undefined && !discard()) return;
    const {manifest, space, preview, files} = data;
    await openProject({slug:manifest.slug, space, preview, initial, assetBytes:async key => files[key],
      room, layout:room === undefined ? undefined : layout ?? $('layout').value});
    current = {bytes, data, slug:manifest.slug};
    markDirty(modified);
    $('edit-room').hidden = false;
    $('hang-open').hidden = preview.version !== 2;
    save.hidden = false;
    save.textContent = t('Save ZIP','Salva ZIP') + ' · ' + manifest.slug;
    modal.close();
    if (!initial) save.focus();
  }
  save.onclick = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([current.bytes], {type:'application/zip'}));
    link.download = current.slug + '.zip';
    link.click();
    markDirty(false);
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  };
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    const rev = show(false);
    $('package-info').textContent = t('Checking files…','Verifica dei file…');
    try {
      if (file.size > maxPackage) throw Error('ZIP > 82 MB');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const data = await inspectArchive(bytes);
      if (rev !== revision) return;
      pending = {bytes, data};
      const {space, preview, manifest} = data;
      $('package-info').textContent = [
        space.nome[lang], manifest.slug + ' · v' + preview.version,
        t('Rooms','Sale') + ' ' + space.sale.length + ' · ' + t('Layouts','Allestimenti') + ' ' + (preview.layouts?.length ?? 1),
        t('Checksums match. Open only projects from trusted sources. Nothing will be uploaded.',
          'Impronte dei file verificate. Apri solo progetti di provenienza affidabile. Nessun file verrà caricato online.')
      ].join('\n');
      accept.hidden = false;
      accept.focus();
    } catch (e) {
      if (rev !== revision) return;
      $('package-info').textContent = t('This is not a valid Creator package.','Il pacchetto Creator non è valido.');
      report(e);
    }
  };
  accept.onclick = async () => {
    accept.disabled = true;
    try { await display(pending); } catch (e) { report(e); } finally { accept.disabled = false; }
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const rev = revision;
    const fields = new FormData(form);
    const value = key => String(fields.get(key) ?? '').trim();
    const button = form.querySelector('button');
    button.disabled = true;
    $('package-error').textContent = '';
    try {
      const files = [...$('pictures').files], pictures = [];
      if (!value('name')) throw Error(t('Name the room.','Dai un nome alla sala.'));
      if (files.length > 3) throw Error(t('Choose up to three images.','Scegli al massimo tre immagini.'));
      for (const file of files) {
        const extension = file.name.split('.').pop().toLowerCase();
        if (!/^(png|jpe?g|webp)$/.test(extension) || file.size > MAX_ASSET) throw Error('PNG, JPEG, WebP · max 20 MB');
        const bitmap = await createImageBitmap(file);
        const widthM = Number(value('cm')) / 100, heightM = widthM * bitmap.height / bitmap.width;
        bitmap.close();
        if (heightM > 3 || heightM < .01) throw Error(t('Adjust the width to keep the height between 1 and 300 cm.','Modifica la larghezza per ottenere un’altezza fra 1 e 300 cm.'));
        pictures.push({title:file.name.replace(/\.[^.]+$/, '').slice(0,160) || 'Opera', widthM, heightM,
          extension, bytes:new Uint8Array(await file.arrayBuffer()), credit:value('credit'), license:value('license')});
      }
      const settings = {name:value('name'), width:Number(value('width')), depth:Number(value('depth')),
        floor:value('floor'), light:value('light'), wall:value('wall'), pictures};
      const bytes = editing === undefined ? await makeStarter(settings)
        : await reviseRoom(current.data, editing, lang, settings);
      const data = await inspectArchive(bytes);
      if (rev === revision) await display({bytes, data}, true, editing);
    } catch (e) { if (rev === revision) report(e); }
    finally { button.disabled = false; }
  };
  if (model) {
    mount.inert=true;
    const i=Number(params.get('room'))-1;
    const room=Number.isInteger(i)&&model.rooms[i]?i:0;
    const layout=params.get('layout')==='studi'||(visit&&params.get('layout')!=='empty')?'studi':'empty';
    $('status').textContent=t('Loading ','Caricamento di ')+model.title[lang]+'…';
    return readModel(model).then(project=>display(project,false,room,layout,true))
      .catch(()=>{throw Error(t('Could not load this gallery. Check your connection and retry.','Impossibile aprire la galleria. Verifica la connessione e riprova.'));})
      .finally(()=>{mount.inert=false;});
  }
  if (params.get('models')==='1')picker.click();
  if (template) {
    mount.inert = true;
    return initialPackage()
      .then(project => display(project,false,0,'salon',true))
      .finally(() => { mount.inert = false; });
  }
}
