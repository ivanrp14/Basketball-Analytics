const definitions = {
  'Mayor ventaja':'Diferencia máxima a favor de Sitges tras una anotación. Cero si nunca se adelantó.',
  'Mayor desventaja':'Mayor déficit del partido desde la perspectiva de Sitges.',
  'Cambios de líder':'Veces que un equipo se pone por delante después de ir por detrás, incluso si hubo un empate intermedio.',
  'Empates':'Veces que se igualó el marcador después de una anotación. Se excluye el 0–0 inicial.',
  'Margen inicial':'Ventaja de Sitges antes de las anotaciones del tramo elegido del cuarto periodo.',
  'Margen final':'Ventaja de Sitges al cierre del cuarto periodo.',
  'Parcial':'Puntos de Sitges y del rival en el tramo indicado, en ese orden.',
  'Tramos':'Periodos continuos en que coincidieron en pista. Cada cuarto se cuenta por separado.',
  '+/− / 40':'Margen del equipo con el grupo en pista, dividido por sus minutos juntos y multiplicado por 40. Requiere tiempos completos con segundos.',
  PJ:'Partidos jugados en la selección.', MIN:'Tiempo jugado en pista. En la tabla avanzada se expresa en minutos decimales.',
  PTS:'Puntos anotados. Cada libre vale uno, cada canasta de dos vale dos y cada triple vale tres.',
  FGM:'Tiros de campo anotados, incluidos los triples.', FGA:'Intentos de campo, sin tiros libres.',
  'TC%':'Porcentaje de acierto en tiros de campo, FGM / FGA.',
  '3PM':'Triples anotados.', '3PA':'Triples intentados.', '3P%':'Porcentaje de triples anotados sobre intentados.',
  '2PM':'Canastas de dos puntos anotadas.', '2PA':'Tiros de dos puntos intentados.', '2P%':'Porcentaje de acierto en tiros de dos.',
  TLM:'Tiros libres anotados.', TLA:'Tiros libres intentados.', 'TL%':'Porcentaje de tiros libres anotados sobre intentados.',
  RO:'Rebotes ofensivos tras un fallo propio.', RD:'Rebotes defensivos tras un fallo rival.', REB:'Suma de rebotes ofensivos y defensivos.',
  AST:'Pases que conducen directamente a canasta.', PER:'Balones perdidos que terminan una posesión.', ROB:'Recuperaciones de balón.',
  DEF:'Acciones defensivas registradas en la columna DEF del informe. Un guion indica que falta el dato.',
  TAP:'Tapones realizados.', SR:'Tapones recibidos.', FC:'Faltas cometidas.', FR:'Faltas recibidas.',
  VAL:'Valoración del informe. Pondera aportaciones positivas y resta errores, faltas y tapones recibidos.',
  EFF:'Eficiencia del informe. Suma puntos, rebotes, asistencias, robos y tapones y resta tiros fallados y pérdidas.',
  '+/−':'Diferencia entre los puntos de Sitges y del rival mientras el jugador o quinteto estuvo en pista.',
  'DIF.':'Puntos de Sitges menos puntos del rival en el tramo indicado.',
  'TS%':'Tiro verdadero. Puntos / [2 × (intentos de campo + 0,44 × intentos libres)], en porcentaje.',
  'eFG%':'Tiro efectivo. (Canastas de campo + 0,5 × triples anotados) / intentos de campo, en porcentaje.',
  ORtg:'Puntos anotados por 100 posesiones.', DRtg:'Puntos recibidos por 100 posesiones. Menos es mejor.',
  NetRtg:'Diferencia entre el rating ofensivo y el defensivo por 100 posesiones.',
  POS:'Posesiones estimadas por partido. Se promedian las estimaciones de los dos equipos.',
  'TOV%':'Pérdidas / (intentos de campo + 0,44 × intentos libres + pérdidas), en porcentaje. Menos es mejor.',
  'ORB%':'Porcentaje de rebotes disponibles capturados en ataque. RO / (RO + RD del rival).',
  FTr:'Intentos de tiro libre por cada 100 tiros de campo intentados.',
  'AST/PER':'Asistencias por cada pérdida de balón. Sin pérdidas se muestra un guion.',
  'PTS/40':'Puntos proyectados a 40 minutos al ritmo del jugador.',
  'REB/40':'Rebotes por 40 minutos en pista.', 'AST/40':'Asistencias por 40 minutos en pista.',
  'T3 / TC':'Porcentaje de intentos de campo que son triples.',
  'AST / canastas':'Asistencias divididas entre canastas de campo, en porcentaje.',
  'PTS / posesión':'Media de puntos por posesión estimada.',
  'Rebote def.':'Porcentaje de rebotes defensivos capturados sobre los disponibles.',
  'Balance':'Victorias y derrotas de los partidos seleccionados.',
  'Victorias':'Porcentaje de partidos ganados.', 'Ajustados · ±5':'Balance en partidos decididos por cinco puntos o menos.',
  'A favor / PJ':'Media de puntos anotados por partido en el tramo seleccionado.',
  'En contra / PJ':'Media de puntos recibidos por partido en el tramo seleccionado.',
  'Margen / PJ':'Diferencia media de puntos por partido en el tramo seleccionado.',
  'Ganados':'Partidos en los que Sitges anotó más que el rival en el tramo elegido.',
  'Empatados':'Partidos con igualdad de puntos en el tramo elegido.', 'Perdidos':'Partidos con menos puntos que el rival en el tramo elegido.',
  'MIN pista':'Suma del tiempo jugado en los partidos incluidos.', 'MIN fuera':'Tiempo del partido que el jugador pasó en el banquillo.',
  'En pista / 40':'Más/menos acumulado × 40 / minutos jugados.',
  'Fuera / 40':'(Margen final acumulado − más/menos del jugador) × 40 / minutos en el banquillo.',
  'Cambio / 40':'Diferencia entre los márgenes por 40 minutos en pista y fuera. No mide por sí sola el impacto individual.',
  'Al cierre':'Marcador acumulado desde el inicio del partido hasta el final del tramo elegido.',
  'PF':'Puntos a favor.', 'PC':'Puntos en contra.', 'C1':'Primer cuarto, minutos 0 a 10.', 'C2':'Segundo cuarto, minutos 10 a 20.',
  'C3':'Tercer cuarto, minutos 20 a 30.', 'C4':'Último cuarto reglamentario, minutos 30 a 40.'
};
const aliases = {
  eFG:'eFG%', 'FTr%':'FTr', 'TL / TC':'FTr', 'Net rating':'NetRtg','Net Rating':'NetRtg','AST / PER':'AST/PER',
  'Dif.':'DIF.',Puntos:'PTS',Rebotes:'REB',Asistencias:'AST',Robos:'ROB',Tapones:'TAP',Pérdidas:'PER',
  'Reb. ofensivos':'RO',Faltas:'FC',Recibidos:'PC','TL rival':'TLA','Pérdidas rival':'PER','eFG% rival':'eFG%',
  'Recibidos / PJ':'En contra / PJ','PTS / PJ':'A favor / PJ','Posesiones / PJ':'POS','Pérdidas rival / PJ':'PER',
  'Tiros de 2':'2P%',Triples:'3P%','Tiros libres':'TL%',T3:'3PM'
};

export const glossary = () => '<div class="modal-body"><dl class="stat-list">'+Object.entries(definitions)
  .map(([code,text])=>`<dt>${code}</dt><dd>${text}</dd>`).join('')+'</dl></div>';

export function labelStats(root) {
  const selector = '.table-sort, th:not([aria-sort]), .rates strong, .net span, .factor-label strong, .tiles small, .hero-stats span, .player-summary span, .comparison-list>div>span, .shot-heading>span:first-child, .ring small, tbody td:first-child:not(:has(*)), .duo>span:first-child, [data-tip]';
  for (const el of root.querySelectorAll(selector)) {
    const label = el.matches('.hero-stats span') ? el.lastChild.textContent.trim() : el.textContent.replace(/[↑↓]/g,'').trim().replace(/\s+/g,' ');
    const code = aliases[label] || label;
    if (Object.hasOwn(definitions,code) && !el.dataset.tip) el.dataset.tip = code+' · '+definitions[code];
    if (!el.dataset.tip) continue;
    el.removeAttribute('title');
    el.setAttribute('aria-description',el.dataset.tip);
    if (!el.matches('button')) el.tabIndex = 0;
  }
}

export function installTips() {
  const box=document.createElement('div');
  box.className='stat-tip';
  box.role='tooltip';
  let active, timer, held, start;
  const target=e=>e.target.closest?.('[data-tip]');
  function hide() {
    clearTimeout(timer);
    active=null;
    box.remove();
  }
  function show(el) {
    hide();
    if (!el?.isConnected) return;
    active=el;
    box.textContent=el.dataset.tip;
    (el.closest('dialog') || document.body).append(box);
    const r=el.getBoundingClientRect();
    const left=Math.max(8,Math.min(innerWidth-box.offsetWidth-8,r.left+(r.width-box.offsetWidth)/2));
    const top=r.top>box.offsetHeight+12 ? r.top-box.offsetHeight-8 : r.bottom+8;
    box.style.left=left+'px';
    box.style.top=Math.max(8,Math.min(top,innerHeight-box.offsetHeight-8))+'px';
  }
  document.addEventListener('pointerover',e=>{ if(e.pointerType==='mouse' && target(e)) show(target(e)); });
  document.addEventListener('pointerout',e=>{ if(active && !active.contains(e.relatedTarget) && e.pointerType==='mouse') hide(); });
  document.addEventListener('focusin',e=>{ if(target(e)?.matches(':focus-visible')) show(target(e)); });
  document.addEventListener('focusout',hide);
  document.addEventListener('pointerdown',e=>{
    hide();
    held=null;
    const el=target(e);
    if(!el || e.pointerType==='mouse') return;
    start=[e.clientX,e.clientY];
    timer=setTimeout(()=>{held=el;show(el);},440);
  });
  document.addEventListener('pointermove',e=>{
    if(start && Math.hypot(e.clientX-start[0],e.clientY-start[1])>10) clearTimeout(timer);
  });
  document.addEventListener('pointerup',()=>{clearTimeout(timer);start=null;});
  document.addEventListener('pointercancel',hide);
  document.addEventListener('contextmenu',e=>{if(target(e) && held) e.preventDefault();});
  document.addEventListener('click',e=>{
    if(held && target(e)===held && e.detail) {
      e.preventDefault();
      e.stopImmediatePropagation();
      held=null;
    } else hide();
  },true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape') hide();});
  for (const type of ['scroll','resize','hashchange']) window.addEventListener(type,hide,true);
}
