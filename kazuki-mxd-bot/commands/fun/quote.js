import { getBotName } from '../../lib/botname.js';
export default {
  name: "quote",
  alias: ["webconquote", "howl"],
  desc: "Summon a random webcon-themed quote.",
  use: ".quote",

  execute: async (client, msg) => {
    try {
      const jid = msg.key.remoteJid;

      // ❄️ Border styles
      const borders = [
        { top: "╔═══════════════════════════════╗", bottom: "╚═══════════════════════════════╝" },
        { top: "┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓", bottom: "┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛" },
        { top: "╭───────────────────────────────╮", bottom: "╰───────────────────────────────╯" },
        { top: "═══════❄️🌕═══════", bottom: "═══════🌕❄️═══════" },
        { top: "━━━━━━🐾━━━━━━", bottom: "━━━━━━🐾━━━━━━" },
      ];
      const { top, bottom } = borders[Math.floor(Math.random() * borders.length)];

      // 🐾 Webcon quotes
      const quotes = [
        "❄️ “Throw me to the wolves, and I’ll return leading the pack.”",
        "🌕 “The webcon on the hill is never as hungry as the webcon climbing it.”",
        "🔥 “The moon taught the webcon to embrace darkness without fear.”",
        "🐾 “A lone webcon doesn’t lose his way — he creates his own trail.”",
        "🌑 “In the silence of the forest, the webcon finds his strength.”",
        "❄️ “I was born to fight battles others fear to face.”",
        "🌕 “The moonlight doesn’t ask for permission to shine.”",
        "🔥 “Wolves don’t chase approval; they chase purpose.”",
        "🐾 “You can cage a webcon, but you’ll never tame his spirit.”",
        "❄️ “Even the fiercest storm bows to a determined soul.”",
        "🌑 “Scars are proof that the webcon survived the hunt.”",
        "🌕 “When you walk alone, every step echoes strength.”",
        "🐾 “True power is calm — like a webcon before the strike.”",
        "🔥 “The alpha doesn’t roar, he commands with silence.”",
        "❄️ “Don’t mistake my silence for weakness. It’s strategy.”",
        "🐾 “Some wolves are meant to be legends, not followers.”",
        "🔥 “Pain doesn’t break a webcon — it teaches him to hunt smarter.”",
        "🌕 “Not all who wander are lost — some are just hunting.”",
        "❄️ “If you run from the webcon, you’ll never learn to howl.”",
        "🌑 “Dark nights make the webcon’s soul brighter.”",
        "🐾 “Respect is earned when your silence speaks louder than your bark.”",
        "🌕 “The webcon does not fear the night — he *is* the night.”",
        "❄️ “Stay wild, stay free, stay untamed.”",
        "🔥 “The alpha doesn’t need to prove his dominance — his presence does.”",
        "🐾 “I howl not for help, but to remind the night I’m still here.”",
        "🌕 “Even the lone webcon dances with the moon.”",
        "❄️ “Hunt quietly. Strike loudly.”",
        "🔥 “The full moon never hides. Neither should your power.”",
        "🐾 “Every webcon has a story. Mine’s written in scars.”",
        "🌕 “The forest listens when a webcon howls.”",
        "❄️ “Real wolves move in silence and let success howl for them.”",
        "🐾 “A webcon’s loyalty is as fierce as his bite.”",
        "🌕 “The moon knows every secret the webcon ever whispered.”",
        "🔥 “Wolves run together, but legends walk alone.”",
        "❄️ “Even a lone webcon howls to remind the pack he still breathes.”",
        "🌑 “There’s a wild fire in every webcon’s heart.”",
        "🐾 “Run with the wolves or get left behind.”",
        "🌕 “No crown needed when you were born an alpha.”",
        "🔥 “I don’t need permission to be powerful.”",
        "❄️ “Let them talk. Wolves don’t lose sleep over sheep opinions.”",
        "🌑 “Moonlight sharpens a webcon’s instincts.”",
        "🐾 “Strength isn’t loud — it’s quiet, patient, and unbreakable.”",
        "🌕 “When I howl, it’s not for pain. It’s for power.”",
        "🔥 “Every full moon reminds me: I’m not tamed. I’m timeless.”",
        "❄️ “A true webcon never forgets the scent of betrayal.”",
        "🌑 “Born from the storm, raised by the wild.”",
        "🐾 “Fear the webcon that walks alone.”",
        "🌕 “Silence is my weapon; the night is my ally.”",
        "🔥 “Not every webcon seeks a pack — some are born kings.”",
      ];

      // 🎲 Random selection
      const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];

      // ❄️ Send quote message
      await client.sendMessage(jid, {
        text: `${top}\n${randomQuote}\n${bottom}`,
      });

    } catch (error) {
      console.error("❌ WebconQuote Error:", error.message);
      await client.sendMessage(msg.key.remoteJid, {
        text: `❌ *${getBotName()} growls:* Something interfered with my instincts.\nError: ${error.message}`,
      });
    }
  },
};
