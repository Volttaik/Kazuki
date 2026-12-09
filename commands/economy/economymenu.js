import { sendSubMenu } from '../../lib/menuHelper.js';
import { getCardBuffer } from './_card.js';
import { getBotName } from '../../lib/botname.js';
import { getFooter } from '../../lib/menuHelper.js';

export default {
  name: "economymenu",
  alias: ["ecomenu", "ecohelp", "economyhelp", "moneymenu", "economy"],
  desc: "Shows economy commands",
  category: "Economy",
  usage: ".economymenu",

  async execute(sock, m, args, PREFIX) {
    const jid = m.key.remoteJid;
    const p = PREFIX || global.prefix || '.';

    const commandsText = `╭─⊷ *💰 ECONOMY*
│
├─⊷ *💵 MONEY*
❑  • balance
❑  • daily
❑  • work
❑  • deposit
❑  • withdraw
❑  • pay
│
├─⊷ *🎲 RISK*
❑  • gamble
❑  • rob
│
├─⊷ *📊 STATS*
❑  • profile
❑  • leaderboard
│
├─⊷ *💡 TIPS*
❑  • ${p}work list — pick a job
❑  • ${p}daily — claim every 24h
❑  • ${p}deposit all — keep coins safe
│
╰─⊷ ${getFooter(m.key.participant || m.key.remoteJid)}`;

    // The card image is the visual face of the economy system.
    const card = getCardBuffer();
    if (card) {
      await sock.sendMessage(jid, {
        image: card,
        mimetype: 'image/png',
        caption: commandsText
      }, { quoted: m });
      return;
    }

    await sendSubMenu(sock, jid, `${getBotName()} Economy`, commandsText, m, p);
  }
};
