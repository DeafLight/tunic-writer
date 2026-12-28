// Speech synthesis in its own thread, so that the page does not freeze.
// kokoro.web.js: dist/ file of the npm package kokoro-js@1.2.1 (Apache-2.0), unchanged.
// The model (90 MB) and the voices come from Hugging Face, then stay in the browser cache.
import { KokoroTTS } from './kokoro.web.js';

let model;
const load = () => model || (model = KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
  dtype: 'q8',
  device: 'wasm',
  progress_callback: ({ status, file, progress }) => {
    if (status == 'progress' && file.endsWith('.onnx')) postMessage({ progress });
  },
}).catch(error => {
  model = null;
  throw error;
}));

onmessage = async ({ data: { id, chunks, voice } }) => {
  try {
    const tts = await load();
    postMessage({ id, generating: true });
    for (const phonemes of chunks) {
      const { input_ids } = tts.tokenizer(phonemes, { truncation: true });
      const { audio, sampling_rate: rate } = await tts.generate_from_ids(input_ids, { voice, speed: 0.9 });
      postMessage({ id, audio, rate });
    }
    postMessage({ id, done: true });
  } catch (error) {
    postMessage({ id, error: String(error) });
  }
};
