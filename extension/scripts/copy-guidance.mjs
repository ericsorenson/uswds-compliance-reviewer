// Copies the RAG reviewer's prompts from the eval harness (`uv run rag-export`, D24) into the extension, so the
// on-device check asks Gemini Nano exactly what the eval measured. Each component's prompt carries its checks
// (judgment issues from the taxonomy) with the USWDS guidance they rest on (uswds-site, CC0).
import { copyFileSync, readFileSync } from 'node:fs';

const source = new URL('../../eval/guidance/rag-prompts.json', import.meta.url);
const target = new URL('../src/ai/rag-prompts.json', import.meta.url);

copyFileSync(source, target);
const { components } = JSON.parse(readFileSync(target, 'utf8'));
console.log(`Copied prompts for ${Object.keys(components).join(', ')} to src/ai/rag-prompts.json`);
