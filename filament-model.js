// Surface growth is a property of the current form, never a renderer choice.
export const FILAMENT_DEFAULTS={filLength:0,filCore:1,filCount:18000,filWidth:.002,filTaper:.85,filVariation:.45,filScatter:.35,filBend:.2,filComb:0,filWrap:0,filCurl:0,filFrizz:.12,filClump:0,filClumps:90,filSpread:.4,filPhase:0,filWind:0,filColor:0,filColorScatter:.1,filRootShade:.5,filBaseWidth:.4,filBaseHeight:1.5,filBaseCurve:.7,filBaseBlend:1,filRibbon:0,filBranchAmount:0,filBranchLength:.72,filBranchSpread:.42,filPulse:0,filPulseCycles:2,filPulseWidth:.18,
 filCurlTurns:2,filTintAmount:0,filTintColor:'#ffffff',filOpacity:1};
export const FILAMENT_META={
 filCurlTurns:['Giri del riccio',.25,4,.05], filTintAmount:['Intensità della tinta dei filamenti',0,1,.01], filOpacity:['Opacità dei filamenti',0,1,.01],
 filCore:['Presenza della superficie',0,1,.01],filLength:['Lunghezza',0,1.4,.005],filCount:['Numero di filamenti',100,60000,100],filWidth:['Spessore alla base',.0005,.06,.0005],filTaper:['Assottigliamento verso la punta',0,1,.01],filVariation:['Variazione delle lunghezze',0,1,.01],
 filScatter:['Irregolarità degli innesti',0,1,.01],filBend:['Curvatura del filamento',-1,1,.01],filComb:['Pettinatura sulla superficie',-1,1,.01],filWrap:['Giri sulla forma',-2,2,.01],filCurl:['Arricciamento',0,1,.01],filFrizz:['Irregolarità lungo il filo',0,1,.01],filClump:['Raggruppamento in ciuffi',0,1,.01],filClumps:['Numero di ciuffi',8,250,1],filSpread:['Apertura delle punte',0,1,.01],
 filBaseWidth:['Svasatura',0,3,.01],filBaseHeight:['Altezza base',.2,6,.05],filBaseCurve:['Profilo arrotondato',0,1,.01],filBaseBlend:['Raccordo colore',0,1,.01],filRibbon:['Appiattimento del filamento',0,1,.01],
 filBranchAmount:['Quota di filamenti ramificati',0,1,.01],filBranchLength:['Lunghezza dei rami laterali',.1,1.8,.01],filBranchSpread:['Apertura dei rami laterali',0,1,.01],
 filPulse:['Emissione dell’impulso',0,2,.01],filPulseCycles:['Impulsi sui filamenti per ciclo',1,16,1],filPulseWidth:['Estensione dell’impulso',.03,.5,.01],
 filPhase:['Fase di oscillazione',0,1,.001],filWind:['Ampiezza di oscillazione',0,.5,.005],filColor:['Colore dalla base alla punta',0,1,.01],filColorScatter:['Variazione fra filamenti',0,1,.01],filRootShade:['Ombra alla base',0,1,.01]
};

export const FILAMENT_TRACKS=Object.fromEntries(['filLength','filCore','filWidth','filTaper','filVariation','filBend','filComb','filWrap','filCurl','filCurlTurns','filFrizz','filClump','filSpread','filPhase','filWind','filBaseWidth','filBaseHeight','filBaseCurve','filRibbon','filBranchAmount','filBranchLength','filBranchSpread','filColorScatter','filTintAmount','filOpacity'].map(k=>[k,[FILAMENT_META[k][0],0,Math.max(Math.abs(FILAMENT_META[k][1]),FILAMENT_META[k][2]),FILAMENT_META[k][3]]]));
export function filamentPanel(tab,s,{slider,details,colorField}){
 const rows=keys=>keys.map(k=>slider(k)).join('');
 if(tab==='shape')return details('Filamenti su superficie',
  rows(['filLength','filCount','filWidth','filTaper','filVariation','filScatter','filRibbon','filCore'])+
  details('Base',rows(['filBaseWidth','filBaseHeight','filBaseCurve']))+
  details('Direzione e riccio',rows(['filBend','filComb','filWrap','filCurl','filCurlTurns','filFrizz']))+
  details('Ciuffi',rows(['filClump','filClumps','filSpread']))+
  details('Ramificazione',rows(['filBranchAmount','filBranchLength','filBranchSpread']))+
  '<button type="button" class="quiet" data-jump-tab="color" data-jump-param="filTintAmount">Colore e opacità dei filamenti</button>'+
  '<p class="help">Aumenta Lunghezza dei filamenti per far crescere peli o spine. Regola il diametro alla radice e l’assottigliamento verso la punta. Arricciamento allarga il riccio, Giri del riccio ne regola il passo.</p>');
 if(tab==='motion')return details('Impulsi sui filamenti',rows(['filPulse','filPulseCycles','filPulseWidth'])+'<p class="help">Un impulso luminoso percorre i filamenti dalla base alla punta. L’emissione si somma alla materia.</p>');
 if(tab==='color')return details('Colore dei filamenti',colorField('filTintColor','Tinta dei filamenti')+
  rows(['filTintAmount','filColor','filColorScatter','filRootShade','filBaseBlend'])+
  slider('filOpacity',['Trasparenti','Opacità piena']));
 return '';
}
