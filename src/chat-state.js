// Estado bot on/off por chat. Default OFF en chats nuevos; persiste
// en DATA_DIR/bot-chats.json para sobrevivir redeploys (volumen).
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './config.js';

const archivo = () => join(config.dataDir, 'bot-chats.json');
let chats = null;

function cargar() {
  if (chats) return chats;
  chats = {};
  try {
    if (existsSync(archivo())) {
      const data = JSON.parse(readFileSync(archivo(), 'utf8'));
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        for (const [jid, on] of Object.entries(data)) {
          if (typeof jid === 'string' && on === true) chats[jid] = true;
        }
      }
    }
  } catch { chats = {}; }
  return chats;
}

export function isBotOn(jid) {
  return cargar()[jid] === true;
}

export function setBotOn(jid, on) {
  const estado = cargar();
  if (on) estado[jid] = true;
  else delete estado[jid];
  try {
    mkdirSync(config.dataDir, { recursive: true });
    const tmp = `${archivo()}.tmp`;
    writeFileSync(tmp, JSON.stringify(estado));
    renameSync(tmp, archivo());
  } catch (error) {
    console.error('[bot-chats] no se pudo guardar:', error.message);
  }
  return isBotOn(jid);
}
