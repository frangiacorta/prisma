import {STRUCTURE_DEFAULTS} from './structure-model.js?v=91a41501cf56';
import {cloudBody} from './body-layers.js?v=91a41501cf56';
import {LIVING_STYLES,PARTICLE_STUDIES,SPHERE_FORM} from './particle-model.js?v=91a41501cf56';
export function applyLivingStyle(s,style){
 if(style==='veils'){s.veilAmount=s.veilAmount||.65;return;}
 if(!cloudBody(s)){
  const values={off:STRUCTURE_DEFAULTS,fibres:{structShell:1,structFibres:1},tissue:{structShell:1,structFibres:1,structWeft:1},membrane:{structShell:1}}[style];
  if(values)Object.assign(s,values,{pLiving:0,renderVersion:2});return;
 }
 const values=LIVING_STYLES[style];if(values)Object.assign(s,values);
}
export function livingChooser(s,h){return (s.pLiving===0?h.section('Transizione',`<button class="outline full" data-veil-transform="true">Suddividi questa forma in lamine</button><p class="help">Parti dalla forma che stai creando. Conservi colori, luci e animazioni.</p>`):'')+h.details('Tipo di forma',`<label class="field">Struttura<select data-particle-select="pLiving">${['Volume scolpito','Fibre a posa periodica','Tessuto connesso','Superficie continua','Lamine sovrapposte'].map((n,i)=>`<option value="${i}" ${s.pLiving===i?'selected':''}>${n}</option>`).join('')}</select></label><p class="help">Geometria qui; animazione in Movimento. ${s.pLiving===4?'Apri gradualmente la forma in strati: nessun preset viene caricato.':s.pLiving?"Per aggiungere particelle apri Particelle.":"Scegli una struttura viva per aggiungere granelli."}</p>`);}
export function livingComposition(s,{slider,details}){return details('Integrazione con la struttura',slider('pLivingBlend',['Nuvola libera','Solo struttura'])+slider('pSurfaceBind',['Nel volume','Sulla struttura'])+slider('pLivingOcclusion',['Nucleo visibile','Pelle schermante'])+`<p class="help">A sinistra la superficie segue la nuvola libera. Al centro si aggiungono pelle e fili. Adesione li avvicina alla pelle. Con Solo struttura, Superficie ↔ granelli scompone il materiale lungo le pieghe e i fili. Schermatura attenua i granelli sul retro.</p><button class="outline" data-living-core="true">Aggiungi granelli</button>`);}
export function livingMotion(s,{slider,details}){return (s.pLiving||cloudBody(s))?details('Vincoli di distanza e flessione',['pInflate','pContract','pBundleDelay','pElastic','pBend','pVolumeHold','pSelfContact','pContactClearance'].map(k=>slider(k)).join('')+'<p class="help">Questi vincoli agiscono sulla pelle e sui fili connessi. Conservazione del volume contrasta la contrazione. Distanza tra le pieghe regola il margine del contatto sul reticolo. Nei fasci senza pelle il contatto agisce tra vertici.</p>'):'';}
export function closeLivingSkin(s){if(!s.pLiving)s.pLiving=3;Object.assign(s,{pSkin:1,pSkinOpening:0,pPores:0,pOpening:0});for(const key of ['pSkinOpening','pPores','pOpening'])if(s.motions?.[key])s.motions[key].enabled=false;return s;}
export function livingPanel(s,h){
 const {slider,section,details}=h,sliders=keys=>keys.map(k=>slider(k)).join('');
 const control='<label class="check"><input type="checkbox" data-living-enabled="true" '+(s.pLiving?'checked':'')+'>Superficie connessa alle particelle</label>';
 return section('Superficie e reticolo',control+sliders(['pSkin','pSkinScale','pSkinThickness','pSkinFollow'])+'<button class="outline" data-close-skin="true">Chiudi pelle</button><p class="help">Visibilità non chiude i fori. Chiudi pelle azzera Apertura della pelle, Pori e Sfera ↔ anello. Mantiene materiale, dimensioni, pieghe e movimento. I campi repulsivi possono ancora scavare la superficie.</p>'+details('Reticolo della pelle',sliders(['pThreadOpacity','pThreadWidth','pStrands','pWeft']))+'<p class="help">Pelle, fili longitudinali e trama trasversale si combinano sulla stessa superficie. Particelle e scie restano regolabili nelle rispettive sezioni.</p>')
 +details('Geometria dei fili',sliders(['pBundleAmount','pBundles','pBundleSpread','pFray']))
 +details('Pieghe e aperture della superficie',sliders(['pFoldCount','pFoldDepth','pSkinOpening','pSkinOffset','pPores','pPoreCount'])+'<p class="help">Il bordo e i pori si vedono aumentando la visibilità della pelle. La pelle può seguire un campione dei granelli in movimento. Per portare i granelli su una pelle già deformata, regola la loro adesione in Granelli.</p>');
}
