// Speech → words with times, on this computer. The model downloads once; the video is never uploaded.
import path from 'node:path';
import { ROOT, samples, cleanWords } from './lib.mjs';
const MODELS = { fast: 'onnx-community/whisper-base.en_timestamped', better: 'onnx-community/whisper-small.en_timestamped', any: 'onnx-community/whisper-small_timestamped' };
export async function loadSpeech(which = 'fast') {
  const { pipeline, env } = await import('@huggingface/transformers');
  env.cacheDir = path.join(ROOT, '.models');
  return pipeline('automatic-speech-recognition', MODELS[which], { dtype: 'q8', device: 'cpu' });
}
export async function transcribe(file, { better = false, language } = {}) {
  const asr = await loadSpeech(language ? 'any' : better ? 'better' : 'fast');
  const r = await asr(samples(file), { return_timestamps: 'word', chunk_length_s: 30, stride_length_s: 5, ...(language ? { language, task: 'transcribe' } : {}) });
  return cleanWords(r.chunks || []);
}
