// ==========================================
// WHATSAPP BOT — VERSÃO FINAL ESTÁVEL
// MENU + PEDIDOS + PATCH markedUnread
// ==========================================

const qrcode = require("qrcode-terminal");
const { Client, LocalAuth, MessageMedia } = require("whatsapp-web.js");

// ======================
// UTILIDADES
// ======================
const delay = ms => new Promise(res => setTimeout(res, ms));

function getNomeCliente(msg) {
  return (
    msg._data?.notifyName ||
    msg._data?.pushName ||
    msg.from.replace("@c.us", "")
  );
}

// ======================
// ESTADO DOS PEDIDOS
// ======================
const estados = {};

// ======================
// CONFIGURAÇÕES
// ======================
const DESTINO_COMANDA = "120363424135803281@g.us";

const PIX = {
  nome: "Simone Alves Gomes",
  cpf: "00032118198",
  banco: "NuBank"
};

const cardapio = {
  portuguesa: 40,
  calabresa: 40,
  mista: 40,
  "frango catupiry": 40,
  mussarela: 45,
  sardinha: 45,
  pantaneira: 60,
  "da casa": 55,
  bacon: 50,
  "quatro queijo": 50,
  strogonoff: 50,
  "carne de sol": 55,
  morango: 40,
  banana: 40
};

const taxaEntrega = {
  "dom bosco": 7,
  centro: 8,
  aeroporto: 10,
  "maria leite": 11,
  prevsul: 12,
  cervejaria: 9,
  "nossa senhora de fatima": 10,
  "popular nova": 10,
  "popular velha": 10,
  cristo: 11,
  guatos: 12,
  "centro america": 11,
  "nova corumba": 12,
  flamboyant: 13,
  "ladario centro": 12,
  "ladario bairro": 14,
  default: 0
};

// ======================
// CLIENTE WHATSAPP
// ======================
const client = new Client({
  authStrategy: new LocalAuth({
    dataPath: "./.wwebjs_auth"
  }),
  puppeteer: {
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu"
    ]
  }
});

// ======================
// QR CODE
// ======================
client.on("qr", qr => {
  console.log("📲 Escaneie o QR Code");
  qrcode.generate(qr, { small: true });
});

// ======================
// READY + PATCH
// ======================
client.on("ready", async () => {
  console.log("✅ WhatsApp conectado");

  try {
    const page = client.pupPage;

    await page.evaluate(() => {
      // Blindagem contra erro interno do WhatsApp
      if (window.Store?.Chat?.prototype) {
        window.Store.Chat.prototype.sendSeen = () => {};
        window.Store.Chat.prototype.markSeen = () => {};
        window.Store.Chat.prototype.markedUnread = () => {};
      }

      if (window.WWebJS) {
        window.WWebJS.sendSeen = () => {};
      }
    });

    console.log("🛡️ Patch anti-markedUnread aplicado");
  } catch (e) {
    console.log("⚠️ Patch não aplicado (bot continua estável)");
  }
});

// ======================
// MENSAGENS
// ======================
client.on("message", async msg => {
  try {
    if (!msg.from || msg.from.endsWith("@g.us")) return;
    if (!msg.body) return;

    const texto = msg.body.toLowerCase().trim();

   
    

    // ======================
    // MENU
    // ======================
    if (/^(oi|olá|ola|menu|bom dia|boa tarde|boa noite)$/i.test(texto)) {
      await delay(600);
      await client.sendMessage(
        msg.from,
        "🍕 *Bem-vindo a Simone Massas!*\n\n1️⃣ Fazer pedido\n2️⃣ Ver cardápio"
      );
      return;
    }

    // ======================
    // CARDÁPIO
    // ======================
    if (texto === "2") {
      const imagens = [
        "./cardapio1.png",
        "./cardapio2.png",
        "./cardapio3.png",
        "./cardapio4.png"
      ];

      for (const img of imagens) {
        const media = MessageMedia.fromFilePath(img);
        await client.sendMessage(msg.from, media);
        await delay(1200);
      }

      await client.sendMessage(
        msg.from,
        "🍕 Esse é nosso cardápio!\nDigite *1* para fazer seu pedido."
      );
      return;
    }

    // ======================
    // INICIAR PEDIDO
    // ======================
    if (texto === "1") {
      estados[msg.from] = {
        etapa: "sabores",
        itens: [],
        total: 0,
        taxa: 0
      };

      await client.sendMessage(
        msg.from,
        "🍕 Digite os sabores separados por vírgula\n" +
        "Ex:\ncalabresa, portuguesa\n" +
        "metade calabresa metade bacon\n\n" +
        "Digite *finalizar* quando terminar"
      );
      return;
    }

    // ======================
    // SABORES
    // ======================
    if (estados[msg.from]?.etapa === "sabores") {
      if (texto === "finalizar") {
        estados[msg.from].etapa = "tipoEntrega";
        await client.sendMessage(msg.from, "🚚 Será *entrega* ou *retirada*?");
        return;
      }

      const pedidos = texto.split(/,| e /g).map(p => p.trim()).filter(Boolean);
      let adicionados = [];

      for (const pedidoTexto of pedidos) {
        const sabores = Object.keys(cardapio)
          .sort((a, b) => b.length - a.length)
          .filter(s => pedidoTexto.includes(s));

        if (!sabores.length) continue;

        if (sabores.length >= 2) {
          const v = Math.max(cardapio[sabores[0]], cardapio[sabores[1]]);
          estados[msg.from].itens.push(`🍕 Meia ${sabores[0]} / Meia ${sabores[1]} — R$ ${v},00`);
          estados[msg.from].total += v;
          adicionados.push(`Meia ${sabores[0]} / Meia ${sabores[1]}`);
        } else {
          const v = cardapio[sabores[0]];
          estados[msg.from].itens.push(`🍕 ${sabores[0]} — R$ ${v},00`);
          estados[msg.from].total += v;
          adicionados.push(sabores[0]);
        }
      }

      if (!adicionados.length) {
        await client.sendMessage(msg.from, "❌ Não consegui identificar os sabores.");
        return;
      }

      await client.sendMessage(
        msg.from,
        `✅ Adicionados:\n• ${adicionados.join("\n• ")}\n\nDigite mais ou *finalizar*.`
      );
      return;
    }

    // ======================
    // ENTREGA / RETIRADA
    // ======================
    if (estados[msg.from]?.etapa === "tipoEntrega") {
      if (texto.includes("entrega")) {
        estados[msg.from].etapa = "bairro";
        await client.sendMessage(msg.from, "📍 Informe o bairro");
        return;
      }

      estados[msg.from].etapa = "pagamento";
      await client.sendMessage(
        msg.from,
        `🧾 Pedido:\n${estados[msg.from].itens.join("\n")}\n\n💰 Total: R$ ${estados[msg.from].total},00\n\nForma de pagamento?\n💵 dinheiro\n📱 pix\n💳 cartão`
      );
      return;
    }

    // ======================
    // BAIRRO
    // ======================
    if (estados[msg.from]?.etapa === "bairro") {
      const taxa = taxaEntrega[texto] ?? taxaEntrega.default;
      estados[msg.from].bairro = texto;
      estados[msg.from].taxa = taxa;
      estados[msg.from].total += taxa;
      estados[msg.from].etapa = "endereco";

      await client.sendMessage(msg.from, "🏠 Informe o endereço completo");
      return;
    }

    // ======================
    // ENDEREÇO
    // ======================
    if (estados[msg.from]?.etapa === "endereco") {
      estados[msg.from].endereco = texto;
      estados[msg.from].etapa = "pagamento";

      await client.sendMessage(
        msg.from,
        `🚚 Taxa: R$ ${estados[msg.from].taxa},00\n💰 Total: R$ ${estados[msg.from].total},00\n\nForma de pagamento?\n💵 dinheiro\n📱 pix\n💳 cartão`
      );
      return;
    }

    // ======================
    // PAGAMENTO
    // ======================
    if (estados[msg.from]?.etapa === "pagamento") {
      const pedido = estados[msg.from];
      const nome = getNomeCliente(msg);
      const numero = msg.from.replace("@c.us", "");

      const forma =
        texto.includes("pix") ? "pix" :
        texto.includes("cart") ? "cartão de crédito" :
        "dinheiro";

      let comanda =
        "🧾 *NOVA COMANDA*\n\n" +
        `👤 Cliente: ${nome}\n📞 ${numero}\n\n` +
        pedido.itens.join("\n") +
        `\n\n💰 Total: R$ ${pedido.total},00\n`;

      if (pedido.taxa) {
        comanda += `🚚 Entrega\n📍 ${pedido.bairro}\n🏠 ${pedido.endereco}\n💸 Taxa: R$ ${pedido.taxa},00\n`;
      } else {
        comanda += "🏪 Retirada no balcão\n";
      }

      comanda += `💳 Pagamento: ${forma}`;

      await client.sendMessage(DESTINO_COMANDA, comanda);

      if (forma === "pix") {
        await client.sendMessage(
          msg.from,
          `📱 *PIX CPF*\n\n👤 ${PIX.nome}\n🆔 ${PIX.cpf}\n🏦 ${PIX.banco}`
        );
      } else {
        await client.sendMessage(
          msg.from,
          "✅ Pedido confirmado!\nObrigado pela preferência 🍕"
        );
      }

      delete estados[msg.from];
    }

  } catch (err) {
    console.error("❌ Erro tratado (não derruba):", err.message);
  }
});

// ======================
// ANTI-CRASH GLOBAL
// ======================
process.on("unhandledRejection", err => {
  console.error("⚠️ Promise ignorada:", err?.message);
});

process.on("uncaughtException", err => {
  console.error("⚠️ Exceção capturada:", err?.message);
});

// ======================
// START
// ======================
client.initialize();
