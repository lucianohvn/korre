// ============================
// ⚙️ CONFIGURAÇÕES DO PROJETO
// ============================
// Este é o arquivo onde ficam as "chaves" e ajustes gerais.

// 🔑 Chave da API do OpenRouteService (openrouteservice.org → Dashboard → Tokens)
const CHAVE_ORS = 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6ImMzODA1YWE5ZWRkOWY4YjYzMzM0NjY2N2Y4MjE4MzYwZGQ1NjNkMjA2MWI1OGRkYTFiN2EzMGJkIiwiaCI6Im11cm11cjY0In0=';
//teste
//teste

// Perfil de rota. 'driving-car' segue as regras de trânsito
// (sentido das vias, retornos, conversões proibidas).
const PERFIL_ROTA = 'driving-car';

// 📏 Raio de entrega em metros (medido pelo trajeto, não em linha reta)
const RAIO = 5000;

// Só recalcula as distâncias quando você se mover mais que isso (em metros).
// Evita gastar requisições da API a cada pequena atualização do GPS.
const DESLOCAMENTO_MINIMO = 150;
