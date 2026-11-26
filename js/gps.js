// ====================
// 📡 GPS EM TEMPO REAL
// ====================
// Depende de: config.js, mapa.js, rotas.js e marcadores.js
// Avisa a gaveta.js (se existir) quando a posição ou as distâncias mudam.

// Ícone do usuário: um ponto azul feito em CSS (ver .ponto-usuario no estilo.css)
const iconeUsuario = L.divIcon({
  className: '',                                  // remove o fundo branco padrão do Leaflet
  html: '<div class="ponto-usuario"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 11]                            // centro do ponto = posição exata
});

let marcadorUsuario = null;
let circuloRaio = null;
let posicaoAtual = null;             // última posição recebida do GPS
let ultimaPosicaoCalculada = null;   // posição usada no último cálculo de rotas
let numeroCalculo = 0;               // evita que um cálculo antigo sobrescreva um novo
let erroGPS = null;                  // motivo, se o navegador não liberar a localização
let calculandoDistancias = false;    // true enquanto espera a resposta da API

// Chama uma função da gaveta.js, se ela já estiver carregada
function avisarGaveta(nomeFuncao) {
  if (typeof window[nomeFuncao] === 'function') window[nomeFuncao]();
}

map.locate({
  watch: true,
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 10000
});

// Se o GPS falhar (permissão negada, site em http://, etc.), mostra o motivo
map.on('locationerror', function (e) {
  // Se já temos uma posição, um erro passageiro (ex.: timeout) não importa
  if (posicaoAtual) return;
  erroGPS = e.message;
  console.warn('GPS indisponível:', e.message);
  atualizarBalaoAberto();
  avisarGaveta('atualizarGaveta');
});

// Redesenha o balão que estiver aberto (para mostrar a distância assim que ela chega)
function atualizarBalaoAberto() {
  marcadoresRestaurantes.forEach(m => {
    if (m.isPopupOpen()) m.getPopup().update();
  });
}

map.on('locationfound', function (e) {
  const latlng = e.latlng;
  const primeiraVez = !posicaoAtual;
  posicaoAtual = latlng;
  erroGPS = null;

  // 🔵 ponto azul e círculo: só movem de lugar (não recria a cada atualização)
  if (!marcadorUsuario) {
    marcadorUsuario = L.marker(latlng, { icon: iconeUsuario, zIndexOffset: 1000, keyboard: false })
      .addTo(map)
      .bindPopup("📍 Você está aqui");

    circuloRaio = L.circle(latlng, {
      radius: RAIO,
      color: '#1D5BD8',
      weight: 2,
      dashArray: '6 6',
      fillColor: '#1D5BD8',
      fillOpacity: 0.07,
      interactive: false,
      className: 'circulo-raio'   // o CSS ajusta a cor no modo noite
    }).addTo(map);
  } else {
    marcadorUsuario.setLatLng(latlng);
    circuloRaio.setLatLng(latlng);
  }

  // Na primeira localização, ajusta o zoom para mostrar o raio inteiro.
  // Depois não mexe mais, para não "puxar" o mapa enquanto você olha outra região.
  if (primeiraVez) {
    if (typeof ajustarZoomAoRaio === 'function') ajustarZoomAoRaio();
    else map.setView(latlng, 14);
    atualizarBalaoAberto();   // mostra o botão "Ver trajeto" se já houver um balão aberto
    avisarGaveta('atualizarGaveta');
  }

  // 🛣️ Recalcula as distâncias só se tiver andado o suficiente
  if (!ultimaPosicaoCalculada || latlng.distanceTo(ultimaPosicaoCalculada) > DESLOCAMENTO_MINIMO) {
    ultimaPosicaoCalculada = latlng;
    atualizarDistancias(latlng);
  }
});

// Calcula a distância pelo trajeto até os restaurantes do raio
// e guarda o resultado em cada marcador (aparece no balão e na lista da gaveta)
async function atualizarDistancias(origem) {
  const meuNumero = ++numeroCalculo;
  calculandoDistancias = true;
  avisarGaveta('atualizarGaveta');

  // 1) Pré-filtro rápido em linha reta. O trajeto nunca é menor que a
  //    linha reta, então quem está fora do raio aqui também estaria pela rota.
  //    (Isto é só um filtro: nenhuma distância em linha reta é exibida para lojas distantes.)
  const raioUsado = RAIO;
  const candidatos = marcadoresRestaurantes.filter(m =>
    origem.distanceTo([m.dados.lat, m.dados.lng]) <= raioUsado
  );
  const destinos = candidatos.map(m => [m.dados.lat, m.dados.lng, m.dados.nome]);

  // 2) Distância real pelas ruas, numa única chamada à API
  let resultados;
  try {
    resultados = destinos.length ? await distanciasPorRota(origem, destinos) : [];
    if (destinos.length) ultimoErroRota = null;   // API voltou a responder
  } catch (erro) {
    // Se a API falhar (sem internet, limite atingido...), usa a linha reta
    console.warn('Rota indisponível, usando linha reta:', erro);
    ultimoErroRota = explicarErroORS(erro);   // aparece no balão (marcadores.js)
    resultados = destinos.map(([lat, lng]) => ({
      distancia: origem.distanceTo([lat, lng]),
      duracao: null,
      linhaReta: true
    }));
  }

  // Se enquanto esperava a resposta já começou um cálculo mais novo, descarta este
  if (meuNumero !== numeroCalculo) return;

  // 3) Dentro do raio → rota. Fora → distanciaFora (só se veio de carro, nunca linha reta)
  marcadoresRestaurantes.forEach(m => {
    m.dados.rota = null;
    m.dados.distanciaFora = null;   // você se moveu: distâncias antigas ficam inválidas
    m.dados.erroDistancia = null;
  });
  candidatos.forEach((m, i) => {
    const r = resultados[i];
    if (r.distancia == null) return;
    if (r.distancia <= raioUsado) m.dados.rota = r;
    else if (!r.linhaReta) m.dados.distanciaFora = r;
  });

  calculandoDistancias = false;
  atualizarBalaoAberto();
  avisarGaveta('atualizarGaveta');
}
