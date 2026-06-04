/**
 * main.jsx — App Ketcher (ketcher-react standalone) + bridge postMessage.
 *
 * Roda hospedado (GitHub Pages). A sidebar do Apps Script faz <iframe> deste app e
 * conversa por postMessage — necessário porque a sidebar (googleusercontent.com) e
 * este host (github.io) são ORIGENS DIFERENTES; postMessage é o único canal seguro
 * cross-origin. Assim mantemos a camada de adaptação: a UI fala com `editorAdapter`,
 * que por baixo faz RPC postMessage com este app.
 *
 * Protocolo:
 *   parent -> iframe : { source:'KX', kind:'req', id, method, args }
 *   iframe -> parent : { source:'KX', kind:'res', id, ok, result, error }
 *   iframe -> parent : { source:'KX', kind:'evt', event, ...payload }   // ready, customAction
 *
 * Métodos: getKet, setKet({ket}), exportImage -> PNG base64 (R3), getVersion.
 */
import './require-shim.js'; // DEVE vir antes de ketcher-react (resolve require("raphael"))
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Editor } from 'ketcher-react';
import { StandaloneStructServiceProvider } from 'ketcher-standalone';
import 'ketcher-react/dist/index.css';

// Ações custom (fase 2). Mesma lista da sidebar; o pressionar é roteado por postMessage.
function svgIcon(label) {
  return 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20">' +
    '<text x="2" y="15" font-size="11">' + label + '</text></svg>');
}
const CUSTOM_ACTIONS = [
  { id: 'pka',    title: 'pKa (IonizationPro)',           imageLink: svgIcon('pKa') },
  { id: 'degrad', title: 'Risco degradacao (Degrad Plus)', imageLink: svgIcon('Deg') }
];

// Versão do Ketcher (o build standalone não expõe ketcher.version) — carimbo R5.
const KETCHER_VERSION = '2.28.0';

let ketcher = null;

function post(msg) {
  // PoC: targetOrigin '*' (a origin da sidebar do Apps Script varia). Validamos por shape.
  window.parent.postMessage(Object.assign({ source: 'KX' }, msg), '*');
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]); // tira "data:...;base64,"
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

function getVersion() {
  try { if (ketcher && ketcher.version) return String(ketcher.version); } catch (e) {}
  return KETCHER_VERSION;
}

// ---- RPC server ----
const methods = {
  async getVersion() { return getVersion(); },
  async getKet() {
    if (!ketcher) throw new Error('Ketcher não inicializado.');
    return await ketcher.getKet(); // R1: fonte da verdade
  },
  async setKet(args) {
    if (!ketcher) throw new Error('Ketcher não inicializado.');
    await ketcher.setMolecule(args && args.ket ? args.ket : '');
    return true;
  },
  async exportImage() {
    if (!ketcher) throw new Error('Ketcher não inicializado.');
    const ket = await ketcher.getKet();             // R3: render do canvas inteiro
    // Indigo espera a cor em "R, G, B" (não hex). Fundo branco para a imagem do doc.
    const blob = await ketcher.generateImage(ket, {
      outputFormat: 'png',
      backgroundColor: '255, 255, 255'
    });
    return await blobToBase64(blob);                // base64 puro
  }
};

window.addEventListener('message', async (ev) => {
  const m = ev.data;
  if (!m || m.source !== 'KX' || m.kind !== 'req') return;
  const fn = methods[m.method];
  if (!fn) { post({ kind: 'res', id: m.id, ok: false, error: 'método desconhecido: ' + m.method }); return; }
  try {
    const result = await fn(m.args || {});
    post({ kind: 'res', id: m.id, ok: true, result });
  } catch (e) {
    post({ kind: 'res', id: m.id, ok: false, error: (e && e.message) || String(e) });
  }
});

function onInit(k) {
  ketcher = k;
  window.ketcher = k; // conveniência/debug
  // customButtons -> CUSTOM_BUTTON_PRESSED -> evento customAction (com o KET atual)
  try {
    if (k.eventBus && typeof k.eventBus.on === 'function') {
      k.eventBus.on('CUSTOM_BUTTON_PRESSED', async (id) => {
        let ket = '';
        try { ket = await k.getKet(); } catch (e) {}
        post({ kind: 'evt', event: 'customAction', actionId: id, ket });
      });
    } else {
      console.warn('[host] eventBus indisponível — customButtons não roteados.');
    }
  } catch (e) {
    console.warn('[host] falha ao registrar CUSTOM_BUTTON_PRESSED:', e);
  }
  post({ kind: 'evt', event: 'ready', version: getVersion() });
}

const structServiceProvider = new StandaloneStructServiceProvider();

function App() {
  return React.createElement(Editor, {
    staticResourcesUrl: './',
    structServiceProvider,
    customButtons: CUSTOM_ACTIONS,
    errorHandler: (msg) => console.error('[Ketcher error]', msg),
    onInit
  });
}

createRoot(document.getElementById('root')).render(React.createElement(App));
