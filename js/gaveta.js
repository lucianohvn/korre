// ============================
// ⬆️ GAVETA (bottom sheet) + SLIDER DO RAIO + LISTA DE LOJAS
// ============================
// Depende de: config.js, mapa.js, categorias.js, horarios.js, marcadores.js e gps.js
//
// • Fechada: mostra só o slider do raio, ocupando pouco espaço do mapa.
// • Aberta: puxe a alça para cima (ou toque nela) e veja a lista de lojas do raio.
// • O slider muda o raio, o círculo e o zoom do mapa: raio maior = mapa mais afastado.

const gaveta        = document.getElementById('gaveta');
const alca          = document.getElementById('gaveta-alca');
const slider        = document.getElementById('slider-raio');
const raioValor     = document.getElementById('raio-valor');
const raioResumo    = document.getElementById('raio-resumo');
const lista         = document.getElementById('lista-restaurantes');
const statusGPS     = document.getElementById('status-gps');
const botaoCentro   = document.getElementById('botao-centralizar');
const topo          = document.querySelector('.topo');

let gavetaAberta = false;
let soAbertas = false;

// ---------- Utilidades ----------

const escapar = t => String(t).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const formatarKm = m => (m / 1000).toLocaleString('pt-BR', {
  minimumFractionDigits: m < 10000 ? 1 : 0, maximumFractionDigits: m < 10000 ? 1 : 0
}) + ' km';

// Altura da parte que fica visível com a gaveta fechada (alça + slider)
function alturaFechada() {
  const raio = gaveta.querySelector('.raio');
  return alca.offsetHeight + raio.offsetHeight;
}

// ---------- Posição da gaveta ----------

function posicaoFechadaY() {
  return Math.max(0, gaveta.offsetHeight - alturaFechada());
}

function aplicarPosicao(y, animar = true) {
  gaveta.classList.toggle('arrastando', !animar);
  gaveta.style.transform = `translateY(${y}px)`;
}

function definirAberta(aberta, animar = true) {
  gavetaAberta = aberta;
  // o CSS usa isso para manter a atribuição do mapa acima da gaveta fechada
  document.documentElement.style.setProperty('--altura-fechada', alturaFechada() + 'px');
  aplicarPosicao(aberta ? 0 : posicaoFechadaY(), animar);
  gaveta.classList.toggle('aberta', aberta);
  alca.setAttribute('aria-expanded', String(aberta));
  alca.querySelector('.sr-only').textContent = aberta ? 'Fechar lista de lojas' : 'Abrir lista de lojas';
  document.getElementById('gaveta-conteudo').inert = !aberta;   // fechada: lista fora do Tab
}

// ---------- Arrastar para cima/baixo ----------
// Funciona com dedo e mouse. Toque rápido sem arrastar = abre/fecha.

let arrasto = null;

function iniciarArrasto(e) {
  if (e.target.closest('input, .lista button')) return;   // não rouba o slider nem os itens
  arrasto = {
    inicioY: e.clientY,
    baseY: gavetaAberta ? 0 : posicaoFechadaY(),
    ultimoY: e.clientY,
    ultimoT: performance.now(),
    velocidade: 0,
    moveu: false
  };
  gaveta.setPointerCapture?.(e.pointerId);
}

function moverArrasto(e) {
  if (!arrasto) return;
  const dy = e.clientY - arrasto.inicioY;
  if (Math.abs(dy) > 6) arrasto.moveu = true;
  if (!arrasto.moveu) return;

  const agora = performance.now();
  arrasto.velocidade = (e.clientY - arrasto.ultimoY) / Math.max(1, agora - arrasto.ultimoT);
  arrasto.ultimoY = e.clientY;
  arrasto.ultimoT = agora;

  const y = Math.min(posicaoFechadaY(), Math.max(0, arrasto.baseY + dy));
  aplicarPosicao(y, false);
}

function terminarArrasto(e) {
  if (!arrasto) return;
  const { moveu, velocidade, baseY, inicioY } = arrasto;
  arrasto = null;

  if (!moveu) {
    // Toque simples: só a alça abre/fecha (o clique dela já trata isso)
    if (!e.target.closest('#gaveta-alca')) aplicarPosicao(gavetaAberta ? 0 : posicaoFechadaY());
    return;
  }

  const yFinal = baseY + (e.clientY - inicioY);
  // Gesto rápido decide; senão, abre se passou da metade do caminho
  let abrir;
  if (velocidade < -0.5) abrir = true;
  else if (velocidade > 0.5) abrir = false;
  else abrir = yFinal < posicaoFechadaY() / 2;
  definirAberta(abrir);
  alca.dataset.ignorarClique = '1';   // evita que o "click" do fim do arrasto inverta de novo
}

gaveta.addEventListener('pointerdown', iniciarArrasto);
gaveta.addEventListener('pointermove', moverArrasto);
gaveta.addEventListener('pointerup', terminarArrasto);
gaveta.addEventListener('pointercancel', terminarArrasto);

alca.addEventListener('click', () => {
  if (alca.dataset.ignorarClique) { delete alca.dataset.ignorarClique; return; }
  definirAberta(!gavetaAberta);
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && gavetaAberta) { definirAberta(false); alca.focus(); }
});

window.addEventListener('resize', () => definirAberta(gavetaAberta, false));

// ---------- Raio ligado ao zoom ----------

// Ajusta o zoom para o círculo do raio caber inteiro na parte visível do mapa
// (descontando o cabeçalho em cima e a gaveta fechada embaixo)
function ajustarZoomAoRaio(animar = true) {
  // Se o mapa ainda estiver no meio de uma animação de zoom, o Leaflet ignoraria
  // este pedido. Então espera a animação acabar e tenta de novo.
  if (map._animatingZoom) {
    map.once('zoomend', () => ajustarZoomAoRaio(animar));
    return;
  }
  const centro = posicaoAtual || map.getCenter();
  const limites = L.latLng(centro).toBounds(RAIO * 2);
  map.fitBounds(limites, {
    paddingTopLeft: [16, topo.offsetHeight + 24],
    paddingBottomRight: [16, alturaFechada() + 16],
    animate: animar,
    maxZoom: 17
  });
}

// Reclassifica as distâncias já calculadas para o raio novo, sem chamar a API
function reclassificarPorRaio() {
  marcadoresRestaurantes.forEach(m => {
    const d = m.dados;
    const r = d.rota || d.distanciaFora;
    if (!r) return;
    if (r.distancia <= RAIO) { d.rota = r; d.distanciaFora = null; }
    else { d.rota = null; d.distanciaFora = r.linhaReta ? null : r; }
  });
}

let quadroPendente = null;
let recalculoPendente = null;

function aoMudarRaio(final) {
  RAIO = Number(slider.value);
  raioValor.textContent = formatarKm(RAIO);
  slider.setAttribute('aria-valuetext', `${formatarKm(RAIO)} de raio`);
  atualizarTrilhaSlider();
  if (circuloRaio) circuloRaio.setRadius(RAIO);

  // Enquanto arrasta: zoom acompanha sem animação (no máximo 1 vez por quadro)
  if (!quadroPendente) {
    quadroPendente = requestAnimationFrame(() => {
      quadroPendente = null;
      ajustarZoomAoRaio(final);
    });
  }

  reclassificarPorRaio();
  atualizarGaveta();

  // Ao soltar o slider, recalcula as distâncias pelas ruas (uma chamada só)
  if (final && posicaoAtual) {
    clearTimeout(recalculoPendente);
    recalculoPendente = setTimeout(() => atualizarDistancias(posicaoAtual), 300);
  }
}

// Pinta a parte "preenchida" da trilha do slider
function atualizarTrilhaSlider() {
  const p = (slider.value - slider.min) / (slider.max - slider.min) * 100;
  slider.style.setProperty('--preenchido', p + '%');
}

slider.min = RAIO_MIN;
slider.max = RAIO_MAX;
slider.step = RAIO_PASSO;
slider.value = RAIO;
slider.addEventListener('input', () => aoMudarRaio(false));
slider.addEventListener('change', () => aoMudarRaio(true));

botaoCentro.addEventListener('click', () => {
  if (gavetaAberta) definirAberta(false);
  ajustarZoomAoRaio(true);
});

// ---------- Status do GPS (cabeçalho) ----------

function atualizarStatusGPS() {
  const texto = statusGPS.querySelector('.status-texto');
  statusGPS.classList.remove('ok', 'erro', 'buscando');
  if (posicaoAtual) { statusGPS.classList.add('ok'); texto.textContent = 'GPS ativo'; }
  else if (erroGPS) { statusGPS.classList.add('erro'); texto.textContent = 'Sem GPS'; statusGPS.title = erroGPS; }
  else { statusGPS.classList.add('buscando'); texto.textContent = 'Localizando…'; }
}

// ---------- Lista de lojas ----------

function itemLoja(m) {
  const d = m.dados;
  const cat = CATEGORIAS[d.categoria];
  const aberto = estaAberto(d.nome);
  const r = d.rota;
  const min = r.duracao != null ? `~${Math.max(1, Math.round(r.duracao / 60))} min` : 'linha reta';

  const status = aberto === null
    ? `<span class="chip chip-neutro">Sem horário</span>`
    : aberto
      ? `<span class="chip chip-aberto">Aberto</span>`
      : `<span class="chip chip-fechado">Fechado</span>`;

  return `
    <li>
      <button type="button" class="item-loja${aberto === false ? ' fechada' : ''}" data-indice="${marcadoresRestaurantes.indexOf(m)}">
        <span class="item-icone" style="--cor:${cat.cor}" aria-hidden="true">${cat.emoji}</span>
        <span class="item-info">
          <span class="item-nome">${escapar(d.nome)}</span>
          <span class="item-meta">${status}<span class="item-categoria">${cat.nome}</span></span>
        </span>
        <span class="item-distancia">
          <strong>${formatarKm(r.distancia)}</strong>
          <small>${min}</small>
        </span>
      </button>
    </li>`;
}

function esqueleto(n) {
  return Array.from({ length: n }, () => `
    <li class="esqueleto" aria-hidden="true">
      <span class="esq-icone"></span>
      <span class="esq-linhas"><span></span><span></span></span>
    </li>`).join('');
}

function estadoVazio(icone, titulo, texto) {
  return `<li class="vazio"><span class="vazio-icone" aria-hidden="true">${icone}</span>
            <strong>${titulo}</strong><span>${texto}</span></li>`;
}

function atualizarGaveta() {
  atualizarStatusGPS();

  const noRaio = marcadoresRestaurantes
    .filter(m => m.dados.rota)
    .sort((a, b) => a.dados.rota.distancia - b.dados.rota.distancia);
  const abertas = noRaio.filter(m => estaAberto(m.dados.nome) !== false);
  const visiveis = soAbertas ? abertas : noRaio;

  // Resumo que aparece com a gaveta fechada
  if (!posicaoAtual) {
    raioResumo.textContent = erroGPS
      ? 'Ative a localização para ver as lojas no raio'
      : 'Aguardando sua localização…';
  } else if (calculandoDistancias && !noRaio.length) {
    raioResumo.textContent = 'Calculando distâncias pelas ruas…';
  } else {
    const n = noRaio.length;
    raioResumo.innerHTML =
      `<strong>${n} ${n === 1 ? 'loja' : 'lojas'}</strong> no raio · ${abertas.length} ${abertas.length === 1 ? 'aberta' : 'abertas'} agora` +
      (calculandoDistancias ? ' · <span class="atualizando">atualizando…</span>' : '');
  }

  // Conteúdo da lista
  lista.setAttribute('aria-busy', String(calculandoDistancias));
  if (!posicaoAtual) {
    lista.innerHTML = erroGPS
      ? estadoVazio('📡', 'Localização indisponível',
          'Permita o acesso à localização no navegador. O site precisa estar em https:// ou localhost.')
      : esqueleto(4);
  } else if (calculandoDistancias && !noRaio.length) {
    lista.innerHTML = esqueleto(5);
  } else if (!visiveis.length) {
    lista.innerHTML = soAbertas && noRaio.length
      ? estadoVazio('🌙', 'Nenhuma loja aberta agora', 'Desative o filtro para ver todas as lojas do raio.')
      : estadoVazio('🔍', 'Nenhuma loja neste raio', 'Aumente o raio de busca no slider acima.');
  } else {
    lista.innerHTML = visiveis.map(itemLoja).join('');
  }
}

// Filtro "Só abertas"
const filtro = document.createElement('button');
filtro.type = 'button';
filtro.className = 'filtro';
filtro.setAttribute('aria-pressed', 'false');
filtro.textContent = 'Só abertas';
filtro.addEventListener('click', () => {
  soAbertas = !soAbertas;
  filtro.setAttribute('aria-pressed', String(soAbertas));
  atualizarGaveta();
});
document.querySelector('.lista-titulo').after(filtro);

// Toque numa loja da lista: fecha a gaveta, leva o mapa até ela e abre o balão
lista.addEventListener('click', e => {
  const botao = e.target.closest('.item-loja');
  if (!botao) return;
  const m = marcadoresRestaurantes[Number(botao.dataset.indice)];
  definirAberta(false);
  map.setView(m.getLatLng(), Math.max(map.getZoom(), 16), { animate: true });
  setTimeout(() => m.openPopup(), 350);
});

// Abriu/fechou uma loja com o passar do tempo: atualiza a lista a cada minuto
setInterval(atualizarGaveta, 60 * 1000);

// ---------- Início ----------
raioValor.textContent = formatarKm(RAIO);
atualizarTrilhaSlider();
definirAberta(false, false);
atualizarGaveta();
if (posicaoAtual) ajustarZoomAoRaio(false);
