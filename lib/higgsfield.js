// Higgsfield (connected to the Claude agent of the server as an MCP connector, logged in with the account's
// Higgsfield login): realistic AI voices (ElevenLabs v4 through Higgsfield credits).
import fs from 'node:fs';
import path from 'node:path';
import { agentTask } from './agent.js';

export const HF_VOICES = JSON.parse(fs.readFileSync(path.resolve('assets', 'hf-voices.json'), 'utf8'));
export const hfVoice = (id) => HF_VOICES.find((v) => v.id === id) || null;
const TOOLS = ['ToolSearch', 'mcp__higgsfield__generate_audio', 'mcp__higgsfield__generate_audio_batch', 'mcp__higgsfield__jobs_wait', 'mcp__higgsfield__show_generation_by_ids', 'mcp__higgsfield__estimate_audio_cost'];

// one speech audio per line, in order; returns the result URLs
export async function hfTTS(lines, voiceId, opt = {}) {
  const prompt = `You are a production assistant with the Higgsfield MCP tools. Task: text to speech, nothing else.
Generate exactly ${lines.length} separate speech audios, one for each LINE below, in this order, all with the same voice.
For each line use model "elevenlabs_v4" with params: {"model":"elevenlabs_v4","prompt":"line N","dialogue":[{"text":<the line, exactly as written>,"voice_type":"preset","voice_id":"${voiceId}"}],"stability":${opt.steady ? 0.65 : 0.45},"similarity_boost":0.8,"use_unlim":false}.
Prefer one call to mcp__higgsfield__generate_audio_batch with all lines (if the batch tool refuses, call mcp__higgsfield__generate_audio once per line).
Then call mcp__higgsfield__jobs_wait (timeout_seconds 15) again and again until every job is finished; use mcp__higgsfield__show_generation_by_ids if a URL is missing.
Never generate anything else, never regenerate a line that succeeded, never change the text.
LINES (JSON): ${JSON.stringify(lines)}
Answer ONLY a JSON object: {"urls":["https://... audio of line 1", "... line 2", ...]} with exactly ${lines.length} URLs in the same order, or {"error":"what went wrong"}.`;
  const out = await agentTask(prompt, { tools: TOOLS, maxTurns: 90, timeout: 12 * 60e3 });
  const urls = Array.isArray(out?.urls) ? out.urls.filter((u) => /^https:\/\//.test(u)) : [];
  if (urls.length !== lines.length) throw new Error(out?.error || `Higgsfield returned ${urls.length} of ${lines.length} audios`);
  return urls;
}
