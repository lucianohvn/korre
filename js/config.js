// ============================
// ⚙️ CONFIGURAÇÕES DO PROJETO
// ============================
// Este é o arquivo onde ficam as "chaves" e ajustes gerais.

// 🔑 Chave da API do OpenRouteService (não é mais usada: as rotas agora vêm do OSRM,
// que não precisa de chave. Pode deixar aqui caso queira voltar a usar o ORS.)
const CHAVE_ORS = 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6Ijc0NzIzOTZkMWU2ZDQzZDlhYmJhODU4YjNiYWI5MDAwIiwiaCI6Im11cm11cjY0In0=';

// Perfil de rota do OpenRouteService (só usado se voltar ao ORS)
const PERFIL_ROTA = 'driving-car';

// 📏 Raio de entrega em metros (medido pelo trajeto, não em linha reta).
// É "let" porque o slider da gaveta muda esse valor.
let RAIO = 3500;

// Limites do slider do raio (em metros)
const RAIO_MIN = 500;
const RAIO_MAX = 8000;     // o servidor do OSRM aceita até ~100 lojas por cálculo
const RAIO_PASSO = 250;

// Só recalcula as distâncias quando você se mover mais que isso (em metros).
// Evita gastar requisições da API a cada pequena atualização do GPS.
const DESLOCAMENTO_MINIMO = 150;
