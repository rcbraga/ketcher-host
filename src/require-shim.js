/**
 * require-shim.js — IMPORTAR ANTES do ketcher-react.
 *
 * O bundle do Ketcher contém um `require("raphael")` dinâmico gated em
 * `typeof window !== 'undefined'` que o Vite/Rollup não converte para import.
 * Em runtime no browser isso vira "ReferenceError: require is not defined".
 *
 * Aqui pré-importamos o raphael (entra no bundle) e expomos um `window.require`
 * mínimo que SÓ resolve 'raphael'. Confirmado no bundle: não há nenhuma checagem
 * `typeof require`, então definir window.require não ativa caminhos Node-only.
 *
 * A ordem importa: como as importações ES são avaliadas na ordem de declaração,
 * importar este módulo ANTES de 'ketcher-react' garante que o shim já existe quando
 * o código do Ketcher é avaliado.
 */
import Raphael from 'raphael';

const SUPPORTED = { raphael: Raphael };

if (typeof window !== 'undefined' && typeof window.require !== 'function') {
  window.require = function shimRequire(id) {
    if (Object.prototype.hasOwnProperty.call(SUPPORTED, id)) return SUPPORTED[id];
    throw new Error('require não suportado no browser: ' + id);
  };
}
