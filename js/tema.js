// ============================
// 🌙 MODO DIA / NOITE
// ============================
// O tema inicial já foi aplicado por um script no <head> do index.html.
// Aqui fica só o botão que alterna entre dia e noite.
//
// • Modo noite: as cores dos blocos do mapa são invertidas com um filtro CSS
//   (ver [data-tema="noite"] .leaflet-tile-pane no estilo.css) e a interface usa
//   uma paleta escura com bom contraste.
// • A escolha fica salva neste navegador. Se você nunca escolheu, segue o tema do sistema.

const botaoTema = document.getElementById('botao-tema');
const metaCor = document.querySelector('meta[name="theme-color"]');

function temaAtual() {
  return document.documentElement.dataset.tema === 'noite' ? 'noite' : 'dia';
}

function aplicarTema(tema) {
  const noite = tema === 'noite';
  document.documentElement.dataset.tema = tema;

  // Leitores de tela: o botão diz o que vai acontecer ao tocar
  botaoTema.setAttribute('aria-pressed', String(noite));
  botaoTema.setAttribute('aria-label', noite ? 'Ativar modo dia' : 'Ativar modo noite');
  botaoTema.title = noite ? 'Modo dia' : 'Modo noite';

  // Cor da barra do navegador no celular
  if (metaCor) metaCor.content = noite ? '#1B1F24' : '#ffffff';
}

botaoTema.addEventListener('click', () => {
  const novo = temaAtual() === 'noite' ? 'dia' : 'noite';
  aplicarTema(novo);
  try { localStorage.setItem('korre-tema', novo); } catch (e) { /* navegador sem armazenamento */ }
});

// Se a pessoa nunca escolheu, acompanha quando o sistema muda de tema (ex.: ao anoitecer)
if (window.matchMedia) {
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', e => {
    let salvo = null;
    try { salvo = localStorage.getItem('korre-tema'); } catch (err) {}
    if (!salvo) aplicarTema(e.matches ? 'noite' : 'dia');
  });
}

aplicarTema(temaAtual());
