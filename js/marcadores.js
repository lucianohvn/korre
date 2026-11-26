// ============================
// 📍 MARCADORES DOS ESTABELECIMENTOS
// ============================
// Depende de: mapa.js, estabelecimentos.js, categorias.js, horarios.js e rotas.js
//
// Cada restaurante tem UM marcador só. O GPS não cria marcadores novos:
// ele apenas guarda a distância de rota em "marcador.dados.rota" (dentro do raio)
// ou em "marcador.dados.distanciaFora" (fora do raio, calculada de carro).

// Cria o ícone de gota com o emoji da categoria.
// Se estiver fechado, a gota fica cinza.
function criarIconeRestaurante(chaveCategoria, fechado) {
  const cat = CATEGORIAS[chaveCategoria];
  return L.divIcon({
    className: '',
    html: `<div class="pin-restaurante${fechado ? ' fechado' : ''}" style="--cor:${cat.cor}">
             <span>${cat.emoji}</span>
           </div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 41],     // a ponta da gota fica exatamente no endereço
    popupAnchor: [0, -38]
  });
}

// Traduz o erro do OpenRouteService para uma frase curta
let ultimoErroRota = null;   // guardado para aparecer no balão
function explicarErroORS(erro) {
  const msg = String(erro && erro.message || erro);
  const status = (msg.match(/respondeu (\d{3})/) || [])[1];
  if (/n[ãa]o configurada/.test(msg)) return 'chave da API não configurada (config.js)';
  if (status === '401' || status === '403') return `acesso recusado pela API (erro ${status})`;
  if (status === '429') return 'muitas requisições seguidas, tente de novo em instantes (erro 429)';
  if (/NoRoute|NoSegment/i.test(msg)) return 'sem rua próxima ao ponto';
  if (status === '404' || /routable point/i.test(msg)) return `sem rua próxima ao ponto (erro ${status || '404'})`;
  if (status) return `a API respondeu erro ${status}`;
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return 'sem conexão com a API (internet, firewall ou bloqueador de anúncios)';
  return msg.slice(0, 120);
}

// Formata "3,2 km · ~8 min"
function formatarDistancia(r) {
  const km = (r.distancia / 1000).toFixed(1).replace('.', ',');
  const tempo = r.duracao != null ? ` · ~${Math.max(1, Math.round(r.duracao / 60))} min` : '';
  return `${km} km${tempo}`;
}

// Conteúdo do balão, montado na hora em que você clica
// (assim o status aberto/fechado e a distância estão sempre atualizados)
function montarPopup(marcador) {
  const { lat, lng, nome, categoria, rota, distanciaFora, calculando, erroDistancia } = marcador.dados;
  const temPosicao = typeof posicaoAtual !== 'undefined' && posicaoAtual;
  const cat = CATEGORIAS[categoria];
  const aberto = estaAberto(nome);

  const div = document.createElement('div');
  div.className = 'balao';

  // Cabeçalho: ícone da categoria + nome + categoria
  let html = `
    <div class="balao-topo">
      <span class="item-icone" style="--cor:${cat.cor}" aria-hidden="true">${cat.emoji}</span>
      <div>
        <strong class="balao-nome">${nome}</strong>
        <span class="balao-categoria">${cat.nome}</span>
      </div>
    </div>`;

  // Status de funcionamento
  if (aberto !== null) {
    html += `<div class="balao-linha">
      <span class="chip ${aberto ? 'chip-aberto' : 'chip-fechado'}">${aberto ? 'Aberto agora' : 'Fechado'}</span>
      <span class="balao-horario">Hoje: ${horarioDeHoje(nome)}</span>
    </div>`;
  }

  // Distância (ou o motivo de ainda não ter)
  if (rota) {
    html += `<div class="balao-distancia">
      <span aria-hidden="true">🛵</span><strong>${formatarDistancia(rota)}</strong>
      ${rota.linhaReta ? '<small>(linha reta)</small>' : ''}
    </div>`;
    if (rota.linhaReta && ultimoErroRota) {
      html += `<p class="balao-aviso">⚠️ Rota indisponível: ${ultimoErroRota}</p>`;
    }
  } else if (distanciaFora) {
    // Fora do raio: distância de carro
    html += `<div class="balao-distancia fora">
      <span aria-hidden="true">🚗</span><strong>${formatarDistancia(distanciaFora)}</strong>
      <small>fora do raio</small>
    </div>`;
  } else if (calculando) {
    html += `<div class="balao-carregando" role="status"><span class="spinner" aria-hidden="true"></span>Calculando distância…</div>`;
  } else if (erroDistancia) {
    html += `<p class="balao-aviso">⚠️ ${erroDistancia}</p>`;
  } else if (!temPosicao) {
    const erro = typeof erroGPS !== 'undefined' && erroGPS;
    html += erro
      ? `<p class="balao-aviso">📡 Localização indisponível: ${erro}. Permita o acesso à localização (o site precisa estar em <b>https://</b> ou <b>localhost</b>).</p>`
      : `<div class="balao-carregando" role="status"><span class="spinner" aria-hidden="true"></span>Aguardando sua localização…</div>`;
  }

  div.innerHTML = html;

  // Botão de trajeto (só quando o GPS já achou sua posição)
  if (temPosicao) {
    const botao = document.createElement('button');
    botao.className = 'botao-rota';
    botao.textContent = 'Ver trajeto';
    botao.addEventListener('click', async () => {
      botao.disabled = true;
      botao.innerHTML = '<span class="spinner" aria-hidden="true"></span>Calculando trajeto…';
      botao.setAttribute('aria-busy', 'true');
      try {
        // Rota de carro (PERFIL_ROTA). O retorno já traz distância e tempo.
        const resumo = await desenharRota(posicaoAtual, lat, lng);

        // Sem distância guardada: usa a do trajeto e redesenha o balão.
        // (Antes, toda loja sem rota caía em "fora da área", mesmo dentro do raio.)
        if (!marcador.dados.rota && resumo && resumo.distance != null) {
          const r = { distancia: resumo.distance, duracao: resumo.duration };
          if (r.distancia <= RAIO) marcador.dados.rota = r;
          else marcador.dados.distanciaFora = r;
          marcador.dados.erroDistancia = null;
          marcador.getPopup().update();
          return;
        }
        botao.textContent = 'Ver trajeto';
      } catch (erro) {
        console.error('Erro ao desenhar o trajeto:', erro);
        ultimoErroRota = explicarErroORS(erro);
        botao.textContent = 'Erro ao calcular';
        botao.title = ultimoErroRota;
        // mostra o motivo logo abaixo do botão
        let motivo = div.querySelector('.motivo-erro');
        if (!motivo) {
          motivo = document.createElement('p');
          motivo.className = 'balao-aviso motivo-erro';
          div.appendChild(motivo);
        }
        motivo.textContent = '⚠️ ' + ultimoErroRota;
      }
      botao.disabled = false;
      botao.removeAttribute('aria-busy');
    });
    botao.type = 'button';
    div.appendChild(botao);
  }

  return div;
}

// 🛣️ Calcula a distância SÓ da loja clicada, se ainda não tiver.
// Cobre os casos em que o cálculo geral do gps.js não preencheu esta loja:
// você clicou antes da resposta da API, ou a loja está a mais de 3,5 km em linha reta.
async function calcularDistanciaDaLoja(marcador) {
  const d = marcador.dados;
  const temPosicao = typeof posicaoAtual !== 'undefined' && posicaoAtual;
  if (!temPosicao || d.rota || d.distanciaFora || d.calculando) return;

  const origem = posicaoAtual;
  d.calculando = true;
  d.erroDistancia = null;
  marcador.getPopup().update();

  try {
    const [r] = await distanciasPorRota(origem, [[d.lat, d.lng, d.nome]]);
    // Se você andou muito enquanto esperava, o resultado já não vale
    if (posicaoAtual && origem.distanceTo(posicaoAtual) > DESLOCAMENTO_MINIMO) return;

    if (r.distancia == null) d.erroDistancia = 'Não há rota de carro até esta loja';
    else if (r.distancia <= RAIO) d.rota = r;
    else d.distanciaFora = r;
  } catch (erro) {
    console.error('Erro ao calcular a distância:', erro);
    ultimoErroRota = explicarErroORS(erro);
    d.erroDistancia = 'Não foi possível calcular a distância: ' + ultimoErroRota;
  } finally {
    d.calculando = false;
    if (marcador.isPopupOpen()) marcador.getPopup().update();
  }
}

// Cria todos os marcadores
const marcadoresRestaurantes = estabelecimentos.map(([lat, lng, nome]) => {
  const categoria = categoriaDe(nome);
  const fechado = estaAberto(nome) === false;

  const marcador = L.marker([lat, lng], {
    icon: criarIconeRestaurante(categoria, fechado),
    title: nome
  }).addTo(map);

  marcador.dados = {
    lat, lng, nome, categoria, fechado,
    rota: null, distanciaFora: null, calculando: false, erroDistancia: null
  };
  marcador.bindPopup(montarPopup, {
    // o balão não fica escondido atrás do cabeçalho nem da gaveta
    autoPanPaddingTopLeft: [16, 96],
    autoPanPaddingBottomRight: [72, 170],   // 72 = coluna dos botões à direita
    maxWidth: 280,
    minWidth: 220
  });
  marcador.on('popupopen', () => calcularDistanciaDaLoja(marcador));
  return marcador;
});

// A cada minuto, confere quem abriu ou fechou e troca a cor do ícone
function atualizarAbertos() {
  marcadoresRestaurantes.forEach(marcador => {
    const fechado = estaAberto(marcador.dados.nome) === false;
    if (fechado !== marcador.dados.fechado) {
      marcador.dados.fechado = fechado;
      marcador.setIcon(criarIconeRestaurante(marcador.dados.categoria, fechado));
    }
  });
}
setInterval(atualizarAbertos, 60 * 1000);
