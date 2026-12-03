// Preços e regras de cobrança e acesso (puro, sem banco). O "_" no nome impede a Vercel de expor este arquivo como rota.
import { termoFaltando } from "./_termo.js";

// Centavos. Preço único, qualquer que seja o meio: o checkout do InfinitePay não deixa travar o link no Pix.
export const PRECOS = { inicial: 499, mensalidade: 499, novo_treino: 499 };
export const ABERTOS = ["aguardando_pagamento", "aguardando_confirmacao", "pago", "gerando"];
// Liga os pedidos de treino com IA (inicial e novo treino). Só "1" vale, e só com o termo completo (variáveis TERMO_*).
// Desligado, admin continua podendo pedir para testar (se o termo estiver completo); renovar e ver um treino de IA
// que já existe seguem normais.
export const iaAtiva = () => process.env.TREINO_IA_ATIVO === "1" && !termoFaltando().length;
const EFEITOS = { inicial: { dias: 30, gerar: true }, mensalidade: { dias: 30, gerar: false }, novo_treino: { dias: 0, gerar: true } };
const OITO_SEMANAS = 56 * 864e5;

export const tipoValido = (t) => typeof t === "string" && Object.hasOwn(PRECOS, t);
export const precoDe = (tipo) => (tipoValido(tipo) ? PRECOS[tipo] : undefined);
// Cobrança e conferência usam o valor GRAVADO no pedido (pedido antigo de 9,99 continua 9,99 depois de a tabela mudar);
// a tabela só entra se o pedido não tiver um valor válido.
export const valorDoPedido = (p) => (Number.isSafeInteger(p.valor) && p.valor > 0 ? p.valor : precoDe(p.tipo));
// Um link do InfinitePay por pedido; Pix ou cartão a pessoa escolhe na página do checkout.
export const pagamentoDisponivel = () => !!(process.env.INFINITEPAY_HANDLE && process.env.SITE_URL);
const planoIA = (u) => (u && u.dados && u.dados.plano && u.dados.plano.origem === "ia" ? u.dados.plano : null);

export const acessoAtivo = (u, agora) => !!(u && u.acesso_ate) && new Date(u.acesso_ate) > agora;

export function podePedir(tipo, u, agora, pedidoAberto) {
  if (!tipoValido(tipo)) return { erro: "Tipo de pedido inválido." };
  if (pedidoAberto) return { erro: "Você já tem um pedido em andamento." };
  const p = planoIA(u);
  if (tipo === "inicial" && p) return { erro: "Você já tem um treino personalizado. Renove o acesso ou peça um novo treino." };
  if (tipo !== "inicial" && !p) return { erro: "Peça primeiro o seu treino personalizado." };
  if (tipo === "novo_treino") {
    if (!(agora - Date.parse(p.criado) >= OITO_SEMANAS)) return { erro: "O novo treino fica disponível 8 semanas depois do plano atual." };
    if (!acessoAtivo(u, agora)) return { erro: "Renove o acesso para pedir um novo treino." };
  }
  return { ok: true };
}

export const efeitoDoPagamento = (tipo) => (tipoValido(tipo) ? EFEITOS[tipo] : undefined);

// O plano feito pela IA é pago: só aparece com acesso ativo. PDF e admin aparecem sempre.
export function planoVisivel(u, agora) {
  const p = u && u.dados && u.dados.plano;
  if (!p) return null;
  return p.origem === "ia" && !acessoAtivo(u, agora) ? null : p;
}
