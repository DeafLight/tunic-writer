// Built apart into build/mespeak.js (global `meSpeak`), loaded on the first "Listen"
import meSpeak from './index.js';
import config from './mespeak_config.json';
import voice from './en-rp.json';

meSpeak.loadConfig(config);
meSpeak.loadVoice(voice);

export default meSpeak;
