// ===================
// 🗺️ CRIAÇÃO DO MAPA
// ===================
// Este é o PRIMEIRO arquivo: cria a variável "map" que os outros usam.

// Centralizado na região dos marcadores (Paulista/Janga)
const map = L.map('map', {
  zoomControl: false,   // o controle de zoom é recolocado à direita, longe do cabeçalho
  zoomSnap: 0.25,       // zoom em passos menores: o slider do raio fica mais suave
  zoomDelta: 0.5
}).setView([-7.925, -34.840], 14);

L.control.zoom({ position: 'topright' }).addTo(map);

// Camada do OpenStreetMap
// (abra pelo Live Server/localhost: abrindo direto o arquivo, o OSM bloqueia os blocos do mapa)
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);
