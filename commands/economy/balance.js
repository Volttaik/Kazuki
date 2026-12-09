import { getUser, getMentionTarget, getSender, cleanId, COIN, fmt } from './_store.js';
import { getFooter } from '../../lib/menuHelper.js';
import { sendCard, cardNumber, cardExpiry } from './_card.js';

export default {
    name: 'balance',
    aliases: ['bal', 'wallet', 'cash', 'bankcard'],
    category: 'economy',
    description: 'Check your wallet & bank balance. Shows your economy card.',
    async execute(sock, m, args, PREFIX) {
        const chatId = m.key.remoteJid;
        const senderJid = getSender(m);
        const targetId = getMentionTarget(m) || cleanId(senderJid);
        const isSelf = targetId === cleanId(senderJid);

        const u = getUser(targetId);
        const total = u.wallet + u.bank;
        const mentions = isSelf ? [] : [`${targetId}@s.whatsapp.net`];
        const who = isSelf ? 'Your card' : `@${targetId}`;

        const caption =
            `╭─⌈ ${COIN} *ECONOMY CARD* ⌋\n` +
            `├─⊷ ${who}\n` +
            `├─⊷ Number : \`${cardNumber(targetId)}\`\n` +
            `├─⊷ Expiry : ${cardExpiry(targetId)}\n` +
            `│\n` +
            `├─⊷ Wallet : ${COIN} ${fmt(u.wallet)}\n` +
            `├─⊷ Bank   : ${COIN} ${fmt(u.bank)} / ${fmt(u.bankCap)}\n` +
            `├─⊷ Total  : ${COIN} ${fmt(total)}\n` +
            `├─⊷ Level  : ${u.level}  (XP ${u.xp}/${100 * u.level})\n` +
            `╰⊷ ${getFooter(senderJid)}`;

        await sendCard(sock, chatId, caption, m, mentions.length ? { mentions } : {});
    }
};
