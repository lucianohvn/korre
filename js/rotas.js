// ============================
// 🛣️ ROTAS (OSRM - sem chave de API)
// ============================
// Depende de: mapa.js (map)
//
// Usa o servidor público do OSRM (Open Source Routing Machine), com dados do
// OpenStreetMap. Não precisa de chave nem cadastro.
// Atenção: é um servidor de demonstração, sem garantia de funcionamento e
// não pode ser usado de forma intensa ou comercial. Para um projeto acadêmico, serve bem.
//
// As funções têm os MESMOS nomes e retornos da versão com OpenRouteService,
// então gps.js e marcadores.js continuam funcionando sem mudança.

const OSRM_URL = 'https://router.project-osrm.org';
const OSRM_PERFIL = 'driving';   // de carro (segue sentido das vias)

// Faz uma chamada GET ao OSRM e devolve o JSON da resposta
async function chamarOSRM(caminho) {
  const resposta = await fetch(`${OSRM_URL}/${caminho}`);
  if (!resposta.ok) {
    throw new Error(`OSRM respondeu ${resposta.status}: ${await resposta.text()}`);
  }
  const dados = await resposta.json();
  if (dados.code !== 'Ok') {
    throw new Error(`OSRM: ${dados.code} - ${dados.message || ''}`);
  }
  return dados;
}

// "lng,lat;lng,lat;..." (o OSRM também usa a ordem longitude, latitude)
function coordenadasOSRM(pontos) {
  return pontos.map(([lat, lng]) => `${lng.toFixed(6)},${lat.toFixed(6)}`).join(';');
}

// Calcula, numa ÚNICA chamada, a distância pelo trajeto da origem
// até cada destino.
//
// origem:   L.LatLng (sua posição)
// destinos: [[lat, lng, nome], ...]
// retorna:  [{ distancia: metros, duracao: segundos }, ...] na mesma ordem
async function distanciasPorRota(origem, destinos) {
  const pontos = [[origem.lat, origem.lng], ...destinos];
  const dados = await chamarOSRM(
    `table/v1/${OSRM_PERFIL}/${coordenadasOSRM(pontos)}` +
    `?sources=0&annotations=distance,duration`
  );

  // Linha 0 = sua posição; coluna 0 é ela mesma, então os destinos começam em 1
  return destinos.map((_, i) => ({
    distancia: dados.distances[0][i + 1],   // pode vir null se não houver rota
    duracao: dados.durations[0][i + 1]
  }));
}

// Desenha no mapa o trajeto da origem até um restaurante
let camadaRota = null;

async function desenharRota(origem, lat, lng) {
  const dados = await chamarOSRM(
    `route/v1/${OSRM_PERFIL}/${coordenadasOSRM([[origem.lat, origem.lng], [lat, lng]])}` +
    `?overview=full&geometries=geojson`
  );
  const rota = dados.routes[0];

  if (camadaRota) map.removeLayer(camadaRota);

  camadaRota = L.geoJSON(rota.geometry, {
    style: { color: '#1a73e8', weight: 6, opacity: 0.8, className: 'linha-rota' },
    interactive: false
  }).addTo(map);

  // folga em cima (cabeçalho) e embaixo (gaveta) para o trajeto não ficar escondido
  map.fitBounds(camadaRota.getBounds(), { paddingTopLeft: [40, 110], paddingBottomRight: [40, 180] });

  return { distance: rota.distance, duration: rota.duration };
}

// Apaga o trajeto desenhado (se houver)
function limparRota() {
  if (camadaRota) {
    map.removeLayer(camadaRota);
    camadaRota = null;
  }
}
