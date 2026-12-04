# @matproof/ai

Central AI provider layer. Routes inference to **Privatemode** (Edgeless
Systems confidential computing) through the self-hosted `privatemode-proxy`
Kamal accessory — attested, end-to-end encrypted, EU (Scaleway), no-training.

```ts
import { model, frontierStructured, MODELS } from '@matproof/ai';
import { generateObject } from 'ai';

// classifications / RAG → gemma; structured gen → gpt-oss; editing/agentic → kimi
const { object } = await generateObject({ model: model('balanced'), schema, prompt });

// kimi + generateObject MUST use frontierStructured() (disables reasoning,
// otherwise chain-of-thought leaks into JSON fields)
const { object: o2 } = await generateObject({ model: frontierStructured(), schema, prompt });
```

Rules:

- **Never** call `pm(id)` directly — the default targets the Responses API,
  which the proxy doesn't expose (404). Use `model()` / `pm.chat(id)`.
- Model routing is eval-gated — see
  `docs/privatemode-migration-2026-06/plan.md` §6 before changing `MODELS`.
- Policy *prose* generation, the 2 agentic chat routes, and Claude file
  extraction intentionally do **not** use this package yet (plan §6 HOLDs).
- `PRIVATEMODE_URL` defaults to `http://privatemode-proxy:8080/v1` (Kamal
  internal network). Local dev: run
  `docs/privatemode-migration-2026-06/eval/proxy.sh up` and set
  `PRIVATEMODE_URL=http://localhost:8080/v1`.
