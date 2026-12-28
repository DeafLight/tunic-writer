// Speech service: POST /speak { voice, chunks: [phonemes] } -> WAV. Runs next to the static site.
import { createServer } from 'node:http';
import { KokoroTTS } from 'kokoro-js';

const VOICES = ['bf_emma', 'bm_george'];
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });

const toWav = (samples, rate) => {
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + samples.length * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); // PCM
  wav.writeUInt16LE(1, 22); // mono
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return wav;
};

const synthesize = async ({ voice, chunks }) => {
  const parts = [];
  let rate = 24000;
  for (const phonemes of chunks) {
    const { input_ids } = tts.tokenizer(phonemes, { truncation: true });
    const audio = await tts.generate_from_ids(input_ids, { voice, speed: 0.9 });
    rate = audio.sampling_rate;
    parts.push(audio.audio);
  }
  // Not parts.push(...samples): spreading a few seconds of sound overflows the stack
  const samples = new Float32Array(parts.reduce((total, part) => total + part.length, 0));
  parts.reduce((offset, part) => (samples.set(part, offset), offset + part.length), 0);
  return toWav(samples, rate);
};

const isValid = ({ voice, chunks } = {}) =>
  VOICES.includes(voice) && Array.isArray(chunks) && chunks.length > 0 && chunks.length <= 20 &&
  chunks.every(chunk => typeof chunk == 'string' && chunk.length <= 400);

// One synthesis at a time: each already uses every core
let queue = Promise.resolve();

createServer((request, response) => {
  const reply = (status, type, body) => response.writeHead(status, { 'Content-Type': type }).end(body);
  if (request.method == 'GET' && request.url == '/health') return reply(200, 'text/plain', 'ok');
  if (request.method != 'POST' || request.url != '/speak') return reply(404, 'text/plain', 'not found');
  let body = '';
  request.on('data', data => {
    body += data;
    if (body.length > 16000) request.destroy();
  });
  request.on('end', () => {
    let order;
    try {
      order = JSON.parse(body);
    } catch {
      order = null;
    }
    if (!order || !isValid(order)) return reply(400, 'text/plain', 'bad request');
    queue = queue
      .then(async () => reply(200, 'audio/wav', await synthesize(order)))
      .catch(error => {
        console.error(error);
        reply(500, 'text/plain', 'synthesis failed');
      });
  });
}).listen(3000, () => console.log('Speech service on port 3000'));
