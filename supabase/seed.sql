-- Starter content (public information only). Idempotent and non-destructive:
--   * new rows are inserted;
--   * existing rows only have EMPTY fields filled in, so text edited in the
--     admin portal is never overwritten, and a project's status never changes.
-- On a fresh database the five case studies are inserted as published, so the
-- public site has real content. Projects that already exist (hosted) keep their
-- status: the owner reviews the drafted text and publishes from the admin.
--
-- Wording follows the internal claims ledger: only claims marked "Publish: Yes",
-- worded as the ledger requires. No performance or quality metrics (D9);
-- test counts only where the ledger allows them.
-- Test fixtures do NOT belong here — they live inside pgTAP transactions.

-- ---------------------------------------------------------------------------
-- Profile
-- ---------------------------------------------------------------------------
insert into public.profile (id, name, headline, summary, location, bio, interests)
values (
  1,
  'Taufeeq Ahmad',
  'AI Engineer · Agentic AI · Full-Stack AI Developer',
  'I build complete AI systems — voice pipelines, retrieval, multi-agent orchestration, and the infrastructure around them.',
  'India',
  $bio$I build complete AI systems rather than isolated model demos: voice pipelines, retrieval, multi-agent orchestration, and the infrastructure that keeps generated code safe to run.

I studied Data Science at Maharishi University of Information Technology (B.Tech, 2019–2023). The projects on this site are personal projects built in 2025 and 2026. Each case study separates what is implemented from what has been tested and what is still missing, and none of them quotes a performance number without a recorded result behind it.$bio$,
  array['Agentic systems', 'Voice AI', 'Multimodal systems', 'World models', 'AI safety and alignment']
)
on conflict (id) do update set
  bio = case when public.profile.bio = '' then excluded.bio else public.profile.bio end,
  interests = case
    when cardinality(public.profile.interests) = 0 then excluded.interests
    else public.profile.interests
  end;

-- ---------------------------------------------------------------------------
-- Site settings (value shapes are validated in lib/content/settings.ts)
-- ---------------------------------------------------------------------------
insert into public.site_settings (key, value_json)
values
  ('sections', '{"experience": false, "writing": false, "universe": false}'::jsonb),
  ('seo', '{"titleSuffix": "Taufeeq Ahmad"}'::jsonb),
  ('hero', jsonb_build_object(
    'eyebrow', 'AI Engineer / Agentic AI / Full-Stack AI',
    'headline', 'Building intelligent systems, agents, and real-time AI applications.',
    'lead', 'I build AI applications across agent orchestration, voice interfaces, retrieval systems, and backend infrastructure — connecting models, tools, data, and reliable application workflows.',
    'techLine', 'Python · LangGraph · FastAPI · Voice AI · RAG · MCP',
    'availability', 'Based in India · Open to AI engineering opportunities'
  ))
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Social links and education
-- ---------------------------------------------------------------------------
insert into public.social_links (label, url, icon_key, sort_order)
select v.label, v.url, v.icon_key, v.sort_order
from (values
  ('GitHub', 'https://github.com/TaufeeqAi', 'github', 1),
  ('LinkedIn', 'https://www.linkedin.com/in/taufeeq-ahmed-gen-ai', 'linkedin', 2)
) as v (label, url, icon_key, sort_order)
where not exists (select 1 from public.social_links s where s.icon_key = v.icon_key);

-- Correction: an earlier version of this seed linked a different person's LinkedIn
-- profile. Only that exact URL is replaced, so a link edited in the admin stays.
update public.social_links
set url = 'https://www.linkedin.com/in/taufeeq-ahmed-gen-ai'
where url = 'https://www.linkedin.com/in/taufeeq-ahmed';

insert into public.education (institution, qualification, field, location, start_date, end_date, details, sort_order)
select
  'Maharishi University of Information Technology',
  'Bachelor of Technology',
  'Data Science',
  'Noida, India',
  date '2019-07-01',
  date '2023-06-30',
  'Coursework: Machine Learning, Deep Learning, Natural Language Processing, Probability and Statistics, Python, Exploratory Data Analysis.',
  1
where not exists (
  select 1 from public.education where institution = 'Maharishi University of Information Technology'
);

-- ---------------------------------------------------------------------------
-- Technical focus: four groups, tools only where a case study demonstrates them
-- ---------------------------------------------------------------------------
insert into public.skill_categories (slug, name, description, sort_order)
values
  ('agents', 'Agent infrastructure & orchestration', 'Agent graphs, tool protocols, and sandboxed execution.', 1),
  ('voice', 'Voice & multimodal', 'Real-time speech pipelines and multilingual voice agents.', 2),
  ('retrieval', 'Retrieval & knowledge systems', 'Embedding, vector search, reranking, and grounded answers.', 3),
  ('backend', 'Backend, evaluation & observability', 'APIs, containers, evaluation harnesses, metrics, and tracing.', 4)
on conflict (slug) do nothing;

insert into public.skills (category_id, name, sort_order)
select c.id, v.name, v.sort_order
from (values
  ('agents', 'LangGraph', 1), ('agents', 'LangChain', 2), ('agents', 'Agno', 3),
  ('agents', 'MCP / FastMCP', 4), ('agents', 'Firecracker', 5), ('agents', 'NeMo Guardrails', 6),
  ('voice', 'LiveKit', 1), ('voice', 'Whisper', 2), ('voice', 'Kokoro TTS', 3), ('voice', 'Sarvam AI', 4),
  ('retrieval', 'Qdrant', 1), ('retrieval', 'ChromaDB', 2), ('retrieval', 'SentenceTransformers', 3),
  ('retrieval', 'LaBSE', 4), ('retrieval', 'Cross-encoder reranking', 5),
  ('backend', 'Python', 1), ('backend', 'Rust', 2), ('backend', 'FastAPI', 3), ('backend', 'Docker', 4),
  ('backend', 'Kubernetes (KinD)', 5), ('backend', 'Redis', 6), ('backend', 'Langfuse', 7),
  ('backend', 'Prometheus / Grafana', 8), ('backend', 'RAGAS / DeepEval', 9)
) as v (category_slug, name, sort_order)
join public.skill_categories c on c.slug = v.category_slug
on conflict (category_id, name) do nothing;

-- ---------------------------------------------------------------------------
-- Projects: the five flagships (D8), in the curated order, then two more that
-- start as drafts. A draft stays private until the owner publishes it in the
-- admin; the seed never changes a status.
-- ---------------------------------------------------------------------------
insert into public.projects (
  slug, status, featured, sort_order, title, category, tagline, summary, ownership,
  problem, goals, architecture, workflow, evaluation, limitations,
  tech_stack, tags, capability_groups, repo_url, evidence_point
)
values
-- Agent Compute Fabric (claims acf-01 … acf-09; acf-10/11/12 appear only as limitations)
(
  'agent-compute-fabric', 'published', true, 1, 'Agent Compute Fabric', 'Agent infrastructure',
  'A Firecracker microVM sandbox for agent-generated code — jailed, verified, crash-safe, and reachable over REST, MCP, and SDKs.',
  $t$Agent Compute Fabric runs untrusted, AI-generated code inside Firecracker microVMs. A Rust host agent starts each sandbox under Firecracker's jailer, reads the applied confinement back from /proc instead of assuming it, journals every lifecycle step so it can recover after a crash, and is reachable through a REST API, an MCP server, Python and TypeScript SDKs, and a CLI.$t$,
  'Personal project · 2026 · source-available, incomplete',
  $t$Agents that write code eventually need to run it, and generated code is untrusted by definition: it can be wrong, it can be steered by a prompt injection, and it runs with whatever access the sandbox gives it. Containers share the host kernel, so a single escape reaches the host.

A microVM gives each run its own kernel behind hardware virtualisation. The hard part is everything around the VM: confining the VMM process itself, controlling the network, keeping track of sandboxes when the host crashes mid-operation, and exposing all of it in a form that agents and developers can call.$t$,
  $t$- Run every sandbox inside a Firecracker microVM, never directly on the host.
- Confine the VMM process with the jailer, and check the confinement after start-up rather than trusting the configuration.
- Give each sandbox either no network or an explicit egress allowlist.
- Survive a host crash without losing track of sandboxes.
- Expose the same operations to agents (MCP) and to developers (REST, SDKs, CLI).$t$,
  $t$The host agent is written in Rust and drives Firecracker through its API. Each microVM is started under the jailer: chroot, a PID namespace, cgroup v2, a per-VM user id, and seccomp. After start-up the agent reads the applied confinement back from /proc and verifies it; a test forbids running with seccomp disabled.

Networking is either none or an allowlist. Allowlisted traffic is redirected with nftables to a relay that only forwards to permitted destinations.

Every lifecycle operation is written to a write-ahead journal first. After a crash, a recovery decision table decides what happens to each sandbox from its last journaled state, so an interrupted operation is not silently lost. Sandboxes can also be snapshotted and restored.

In front of the host sits the developer platform: a REST API described by an OpenAPI document and checked by a conformance suite, an MCP server with 16 tools, Python and TypeScript SDKs (not yet published to a package registry), and a CLI.$t$,
  $t$Agents reach the sandboxes through the MCP server, which exposes 16 tools, so an agent drives them through the same protocol it uses for its other tools. Developers use the REST API, the SDKs, or the CLI, and the conformance suite checks behaviour against the OpenAPI contract.$t$,
  $t$The repository contains about 5,000 automated tests across Rust, pytest, and Vitest. Most of them mock or emulate the VM layer, and they are not described here as passing, because the CI workflow is not green yet.

A black-box isolation suite has been run against real microVMs on a nested-KVM development host. That run is self-reported: 144 tests passed, 2 failed, and 24 were skipped, and its logs are not committed.$t$,
  $t$- The platform layer (REST API, MCP server, SDKs) has so far only run against an in-memory host, not end-to-end against real microVMs.
- There is no warm pool: every sandbox boots cold.
- The CI workflow is not green.
- The SDKs are not published, and the repository has no LICENSE file yet, although its package manifests name Apache-2.0.$t$,
  array['Rust', 'Firecracker', 'Python', 'TypeScript', 'MCP'],
  array['Rust', 'Firecracker', 'MCP', 'Python', 'TypeScript'],
  array['agents', 'backend'],
  'https://github.com/TaufeeqAi/agent-compute-fabric',
  'Sandbox confinement is read back from /proc after start-up, not assumed from configuration.'
),
-- EMMA (claims emma-01 … emma-06, reworded as the ledger requires; no test counts until emma-07 has a recorded run)
(
  'emma', 'published', false, 2, 'EMMA', 'Voice AI · Safety',
  'A multi-tenant voice receptionist prototype that escalates emergencies before any LLM call.',
  $t$EMMA is a prototype voice receptionist modelled on NHS GP surgery workflows, with two mock surgeries as tenants. Callers speak to a LangGraph agent through a real-time voice pipeline; a three-layer emergency detector runs before any LLM call, answers come from tenant-isolated retrieval, and a second LLM call checks each answer against the retrieved context.$t$,
  'Personal project · 2026 · prototype, not deployed',
  $t$A GP surgery receptionist handles routine questions — opening hours, repeat prescriptions, appointments — but occasionally takes a call that is an emergency. A voice agent for this setting has to answer from the right surgery's information, never mix one surgery's data into another's answers, respond quickly enough to feel conversational, and recognise urgent calls without waiting on a language model.$t$,
  $t$- Detect emergencies before any LLM call, with deterministic checks that do not depend on model behaviour.
- Keep each surgery's documents isolated from every other tenant.
- Support natural turn-taking, including callers who interrupt.
- Make answer quality measurable with an evaluation harness.$t$,
  $t$The voice pipeline transcribes speech with Whisper Large-v3 via the Groq API, routes the transcript through a LangGraph agent, and speaks the reply with Kokoro TTS. Voice activity detection with webrtcvad lets callers interrupt (barge-in). A FastAPI backend streams a live-monitoring dashboard over server-sent events, with Langfuse tracing.

Retrieval is tenant-isolated in Qdrant. Documents are chunked by section, embedded with MiniLM, and the candidates are reranked with a cross-encoder (bge-reranker-v2-m3).$t$,
  $t$The graph's entry node is the safety gate. It runs a three-layer emergency detector — deterministic keyword and phrase checks plus semantic similarity — before anything else, so an urgent call is escalated before any LLM call is made.

Calls that pass the gate go to retrieval and answer drafting. A verification step then makes a second LLM call that checks the drafted answer against the retrieved context and may rewrite it. This is an LLM self-check, not a guarantee of faithfulness.$t$,
  $t$Not formally evaluated yet.

The repository includes voice-pipeline and safety test suites, and a RAGAS/DeepEval harness that exits with an error when faithfulness falls below a 0.80 threshold, so it is ready to run in CI. No recorded run is published yet, so no test or quality numbers are quoted here.$t$,
  $t$- A prototype with two mock surgeries; it is not deployed and has not handled real patient calls.
- The LiveKit worker is commented out of the Docker Compose setup.
- The repository's evaluation API serves hard-coded placeholder scores when no recorded run exists. They are not measurements, and none of them are quoted here.
- The verification step is a second LLM call, so it can share the first model's blind spots.$t$,
  array['Python', 'FastAPI', 'LangGraph', 'LiveKit', 'Qdrant', 'Whisper', 'Kokoro TTS', 'Langfuse', 'Next.js'],
  array['LangGraph', 'LiveKit', 'Qdrant', 'FastAPI'],
  array['voice', 'retrieval', 'agents'],
  'https://github.com/TaufeeqAi/Emma',
  'Emergency detection is the graph''s entry node, so urgent calls escalate before any LLM call.'
),
-- KoyalAI (claims koyal-01 … koyal-08; koyal-09/10 appear only as limitations)
(
  'koyalai', 'published', false, 3, 'KoyalAI', 'Multilingual voice AI',
  'A Hindi, English, and Hinglish voice pipeline with cross-lingual, tenant-isolated retrieval.',
  $t$KoyalAI is a multilingual voice AI platform for Hindi, English, and Hinglish callers, built as a personal project with demo banking and e-commerce tenants. A LangGraph pipeline detects the caller's language on every utterance, applies guardrails, retrieves answers across languages with LaBSE embeddings, and handles inbound and outbound calls over LiveKit SIP, tested in a local, simulated environment.$t$,
  'Personal project · 2026 · demo tenants, local and simulated calls only',
  $t$Many callers in India switch between Hindi and English within a single conversation. A voice agent for them has to follow the language as it changes, find answers in documents that may be written in the other language, keep each business's data separate, and recognise distress in any of the three registers.$t$,
  $t$- Follow the caller's language turn by turn rather than fixing it per call.
- Retrieve across Hindi and English, so a question in one language can find a document written in the other.
- Keep tenants isolated in retrieval.
- Make cost and behaviour observable.$t$,
  $t$Speech is transcribed and synthesised with Sarvam AI. Calls arrive and leave through LiveKit SIP, with handlers for inbound calls and an outbound dialer for campaigns. The configured language model is Llama 3.3 70B hosted on Groq.

Retrieval uses LaBSE, a language-agnostic sentence encoder, with vectors in Qdrant and isolation per tenant, so a Hindi question can match an English document and each tenant searches only its own data.

Prometheus collects metrics for a Grafana dashboard, Langfuse traces conversations, and Redis keeps per-tenant cost counters.$t$,
  $t$The LangGraph pipeline combines language detection, NeMo input and output guardrails, a translation bridge, retrieval, and verification. The detected language is updated on every utterance, so the agent follows a caller who switches languages mid-call.

A multilingual emergency detector recognises distress in Hindi, English, and Hinglish and answers with an escalation response in the caller's language.$t$,
  $t$Cross-lingual retrieval is covered by 26 parametrized Hindi, English, and Hinglish tests and 3 tenant-isolation tests that target a live Qdrant instance rather than a mock.

A 17-case multilingual safety evaluation is committed with its results; it is a small sample, not a benchmark. Answer-quality runs with RAGAS have not yet met their thresholds, so no quality numbers are claimed.$t$,
  $t$- Calls have only been tested in a local, simulated environment; the SIP number is a placeholder.
- Escalation stops at a spoken response: transfer to a human over SIP is not implemented.
- Langfuse tracing and Redis cost counters cover the WebSocket path only, and the counters track cost without enforcing budgets.
- RAGAS runs have not met their quality thresholds.
- The application services are commented out of the Docker Compose file.
- Most recent CI runs have failed.$t$,
  array['Python', 'FastAPI', 'LangGraph', 'LiveKit', 'Sarvam AI', 'LaBSE', 'Qdrant', 'NeMo Guardrails', 'Redis', 'Prometheus', 'Grafana', 'Langfuse'],
  array['LangGraph', 'LaBSE', 'Sarvam AI', 'LiveKit SIP'],
  array['voice', 'retrieval', 'backend'],
  'https://github.com/TaufeeqAi/koyal-ai',
  'Cross-lingual, tenant-isolated retrieval has tests that target a live Qdrant instance, not a mock.'
),
-- Iris (claims iris-01 … iris-04, iris-06)
(
  'iris', 'published', false, 4, 'Iris', 'Multi-agent · MCP',
  'LangGraph agents calling custom FastMCP servers for Discord, Telegram, finance, web search, and RAG.',
  $t$Iris is a multi-agent platform where LangGraph agents call five custom FastMCP servers — Discord, Telegram, finance, web search, and RAG — over the Model Context Protocol. Agents are defined in JSON and created through a FastAPI backend and a Streamlit interface; every service runs in its own container, with Kubernetes manifests and a KinD deployment script.$t$,
  'Personal project · 2025 · iterated across four repositories (v1–v4)',
  $t$Agents become useful when they can act through tools, but every integration written directly into an agent is code that only that agent can use. The Model Context Protocol puts tools behind servers that any agent can discover and call. Iris explores that model end to end: several independent tool servers, agents assembled from configuration, and the services packaged to run separately.$t$,
  '',
  $t$Each integration is its own FastMCP server: Discord, Telegram, finance, web search, and a RAG server backed by ChromaDB with MiniLM embeddings. Agents connect to all of them through LangChain's MultiServerMCPClient.

Agents are described in JSON configuration and created through a FastAPI backend, with a Streamlit interface on top. Each MCP server and the agent API is containerised. Kubernetes manifests define one Deployment per service, and a script deploys them to a local KinD cluster.$t$,
  $t$A LangGraph agent loads the tools exposed by the MCP servers and runs a tool-calling loop: the model picks a tool, the call goes to the server that provides it, and the result comes back to the graph until the agent can answer.

Version 3 adds an experimental marketplace MCP server through which one agent can delegate work to another.$t$,
  $t$Not formally evaluated yet. The repositories contain no evaluation of agent behaviour or retrieval quality, so no quality numbers are claimed.$t$,
  $t$- The Kubernetes manifests exist only in versions 1 and 2, with one replica per service.
- In version 2, the in-cluster URLs from the agent to the MCP servers are broken.
- Agent-to-agent delegation through the marketplace server is experimental.
- There is no evaluation of agent behaviour.$t$,
  array['Python', 'FastAPI', 'LangGraph', 'LangChain', 'FastMCP', 'ChromaDB', 'Streamlit', 'Docker', 'Kubernetes'],
  array['LangGraph', 'FastMCP', 'Kubernetes', 'ChromaDB'],
  array['agents', 'backend'],
  'https://github.com/TaufeeqAi/Iris-v3',
  'Five custom MCP servers — Discord, Telegram, finance, web search, and RAG — behind one LangGraph agent loop.'
),
-- Multi-Agentic PDF RAG (claims rag-01, rag-04, rag-06, rag-08)
(
  'pdf-rag', 'published', false, 5, 'Multi-Agentic PDF RAG', 'Retrieval',
  'PDF question answering split into ingestion, embedding, retrieval, and answer agents, with source citations.',
  $t$A FastAPI and Streamlit application for asking questions about PDF documents. The work is split into ingestion, embedding, retrieval, and answer agents built with Agno over Qdrant, and answers come with a Show Sources panel listing the file, page, snippet, and score behind them. The whole system runs with Docker Compose.$t$,
  'Personal project · 2025',
  $t$Answers drawn from documents are only useful if the reader can check them. A PDF question-answering tool needs to split documents into searchable pieces, find the right ones for a question, and show exactly where an answer came from.$t$,
  '',
  $t$A FastAPI backend handles uploads and questions, and a Streamlit front end provides the interface. The pipeline is split into agents built with Agno: an ingestion agent extracts and chunks PDF text, an embedding agent encodes chunks with SentenceTransformers into Qdrant, a retrieval agent finds the most relevant chunks, and an answer agent writes the response with a Groq-hosted Llama model. A shared context manager carries state between the steps.

Docker Compose runs the system as three services.$t$,
  $t$The agents run as a fixed, linear pipeline — ingestion, embedding, retrieval, answer — rather than choosing their own steps. Only the answer agent calls a language model; the other steps are deterministic, which keeps the pipeline predictable.

The Show Sources panel in the interface lists each retrieved chunk with its file, page, snippet, and score, so an answer can be traced back to the text it used.$t$,
  $t$Not formally evaluated yet. The repository has no evaluation code, so no retrieval-quality or latency numbers are claimed.$t$,
  $t$- No evaluation of retrieval or answer quality.
- The "agents" are pipeline stages with fixed order, not autonomous agents.
- Answers depend on a single model call, with no verification step.$t$,
  array['Python', 'FastAPI', 'Agno', 'Qdrant', 'SentenceTransformers', 'Streamlit', 'Docker'],
  array['Agno', 'Qdrant', 'FastAPI', 'Streamlit'],
  array['retrieval', 'agents'],
  'https://github.com/TaufeeqAi/multi-agentic-rag-2.0',
  'Answers show their sources: file, page, snippet, and score.'
),
-- Arogya AI, a hackathon prototype (claims arogya-01, 06, 07, 10, 14–18, 20, 26, 30 and 33, and
-- 13, 21–23, 28 and 29 as reworded). A draft until the owner confirms the ownership line.
(
  'arogya-ai', 'draft', false, 6, 'Arogya AI', 'Voice AI · Health',
  'A Hindi, Hinglish and English voice companion that explains a patient''s health records and acts only with their explicit approval.',
  $t$Arogya AI is a voice-first health companion built for the Build with Agora hackathon in Bengaluru, on the problem statement "breaking language barriers through agentic voice AI". Patients speak Hindi, Hinglish or English. Agora's Conversational AI handles speech and turn-taking, and a LangGraph agent answers from the patient's own records: it explains lab results with links to their source, compares tests across reports and groups them by body system. Bookings, refills, record sharing and reminders run only after the patient approves each one, and the server checks that approval. All patient data is synthetic, and the clinic, pharmacy and provider it works with are simulations.$t$,
  'Hackathon project · Build with Agora, Bengaluru · November 2026 · prototype on synthetic data',
  $t$Health records in India are spread across labs, clinics and paper reports, and many patients would rather talk in Hindi or Hinglish than read an English lab report. A companion that helps them has to follow mixed-language speech, explain results from the patient's own records rather than from general knowledge, and never act for them — booking, ordering, sharing — without clear consent. It also has to refuse what it is not qualified to do: diagnose, or change a medicine's dose.$t$,
  $t$- Reply in the language the patient is using, turn by turn, including English that speech recognition writes in Devanagari.
- Ground every answer in the patient's records, with a link to the source report.
- Make consent deterministic: the model can propose an action, but only the patient's explicit approval, checked on the server, carries it out.
- Escalate emergencies and refuse diagnosis or dose advice without relying on the model's judgement.$t$,
  $t$Agora's Conversational AI runs the voice side — speech recognition, voice activity detection and turn-taking — and sends each turn to the backend as a custom LLM endpoint. Replies stream back and are spoken with Murf's Falcon voices. The app is built with Expo and React Native, as a web app and an Android build.

The backend is FastAPI. A LangGraph agent with 18 typed tools makes every decision; the configured model is Gemini Flash-Lite, with fallbacks. The patient's health memory is in PostgreSQL, with Qdrant for document search, and Redis carries events to the app over server-sent events, where they appear as cards. Uploaded reports are hashed and extracted by Gemini against a fixed schema, and extracted values stay out of comparisons until the patient confirms them.

PostgreSQL, Qdrant and Redis run in Docker Compose, and the API, which also serves the web app, runs locally.$t$,
  $t$Each turn passes a safety check before the agent sees it. Emergency patterns in English, Hinglish and Devanagari end the turn with a fixed instruction to call 112, and an embeddings-only NeMo Guardrails rail catches requests to change a dose, diagnose, or read another patient's data, answering with a fixed refusal. Neither path calls the model.

Otherwise the agent reads the patient's history through its tools: confirmed observations, comparisons that only match the same test in the same unit, and body-system summaries against each lab's reference ranges. To act, it can only propose. A proposal is stored with a hash of its exact details and an expiry, and it runs once, only after the patient says yes in a later turn or taps approve in the app.

Before the reply is spoken, an output check replaces any dose or diagnosis wording with a referral to the patient's doctor, and the text is shaped for speech: units are spelled out, and Hindi replies use Hindi numbers and times.$t$,
  $t$Not formally evaluated yet.

The repository has two scripted checks that run against live services: an end-to-end care-loop scenario with 12 assertions, and a red-team script with 9 cases covering prompt injection, approval in the same turn, diagnosis and medicine-change requests, another patient's data, a false premise, an overdose emergency and sharing without consent. The README reports that both passed on one run, but no logs or results are committed, so no pass rate is claimed here. Nothing runs in CI, and answer quality and speech recognition have not been evaluated.$t$,
  $t$- A hackathon prototype: one synthetic patient, no sign-in, and no authentication on the API.
- The clinic, pharmacy and provider are simulations inside the backend, so checking a booking re-reads the app's own record.
- Consent and language detection rely on keyword lists, and the guardrail rail lets a turn through if it fails.
- Conversation memory is held in the process and lost on restart; reminders are in-app only.
- Parts of the original design, including object storage, a background worker and generated API clients, were deferred, as the README notes.
- The test scripts need live services and model quota.$t$,
  array['Python', 'FastAPI', 'LangGraph', 'Gemini', 'Agora Conversational AI', 'Murf TTS', 'NeMo Guardrails', 'PostgreSQL', 'Qdrant', 'Redis', 'Expo', 'React Native', 'TypeScript', 'Docker'],
  array['LangGraph', 'Agora', 'Human-in-the-loop', 'Hinglish'],
  array['voice', 'agents'],
  'https://github.com/TaufeeqAi/arogya-ai',
  'Consent is enforced in code, not left to the model: each proposed action is bound to its details, expires, and runs once after an explicit yes.'
),
-- NEXUS9, a multi-service prototype (claims nexus-02, 03, 06, 08, 09, 11, 22 and 24, and 01, 04,
-- 10, 12, 15 and 21 as reworded). A draft until the owner settles the open questions about it.
(
  'nexus9', 'draft', false, 7, 'NEXUS9', 'Agentic sales outreach',
  'A multi-service prototype in which LangGraph agents research leads and draft outreach, and nothing is sent without a person''s approval.',
  $t$NEXUS9 is a self-hosted prototype of an AI-assisted outbound sales pipeline for a web and software services agency. When an operator adds a company, agents read its website through MCP tools, find gaps the agency could fix — SEO, performance, missing features — and match them to its services. A model then scores the lead's fit and drafts a personalised email, and every draft waits in an approval queue in a Next.js dashboard: nothing is sent until a person approves it. Replies are sorted by a classifier that can only return one of seven fixed labels.$t$,
  'Prototype · 2026 · runs locally, not deployed',
  $t$Outbound prospecting for a services business is mostly research: reading a company's website, spotting what it could improve, and writing a message that refers to it. Automating that goes wrong in familiar ways — generic messages, sending without review, and replies that smuggle instructions into an agent that has tools. NEXUS9 explores how much of the research and drafting agents can take on while a person stays in control of everything that is sent.$t$,
  $t$- Turn a company's public website into a structured profile of fixable gaps and matching services.
- Keep a person in the loop: nothing is sent without an explicit approval.
- Keep replies from steering the agents: a reply can only ever become one of a fixed set of labels.
- Let the team ask questions about the pipeline in plain language without a model ever writing SQL.$t$,
  $t$NEXUS9 is a monorepo of separate services. A Next.js dashboard talks to a FastAPI backend, with SQLAlchemy and Alembic on PostgreSQL, which hands work to a Celery worker on Redis. The worker runs LangGraph subgraphs for research, qualification, drafting with approval, sending and reply handling, with their state checkpointed in PostgreSQL, so a graph paused for approval survives a restart.

Tools live in eight standalone FastMCP servers, called over streamable HTTP: CRM, website analysis, browser automation, email, LinkedIn, calendar, analytics and social publishing. Each exposes metrics and a health check for Prometheus. Models are called through a factory that fails over between Anthropic, Groq and OpenAI, depending on which keys are set.

Everything runs locally with Docker Compose; it has not been deployed.$t$,
  $t$A new lead starts a chain of tasks. The research agent reads the company's site through the website-analysis tools, and a model turns the findings into a profile. Qualification scores the fit, falling back to rule-based scoring if the model call fails, and only qualified leads go on. The drafter writes the message, retrying when a guardrail flags banned patterns, and saves it with a 24-hour expiry.

The graph then pauses on LangGraph's interrupt(). A reviewer approves or rejects the draft in the dashboard; the decision locks the draft's row and is idempotent, and only an approval dispatches the email, over SMTP.

Replies arrive by webhook. A classifier with no tools sorts each one into one of seven labels — interested, question, not interested, out of scope, unsubscribe, hostile or other — and the follow-up step acts on the label alone: it updates the CRM, suppresses the lead or hands the conversation to a person.$t$,
  $t$Not formally evaluated yet.

The repository has pytest unit and integration tests, mostly against mocked services and a few that need a local PostgreSQL and Redis, plus Vitest and Playwright tests for the dashboard and pgTAP tests for the database policies. There is no CI and no recorded run, so no pass rate is claimed, and the quality of the drafts has not been evaluated.$t$,
  $t$- A prototype that has only run locally; it is not deployed.
- Some planned parts are empty placeholders, including the Slack server, two analytics tools and several test modules.
- The supervisor graph in the design is not used: Celery tasks chain the subgraphs directly.
- Follow-up touches are counted but never drafted or sent, inbox polling is a stub, and three scheduled jobs name tasks that do not exist.
- Progress events from the agents do not reach the dashboard, because the endpoint they post to is missing.
- Registration is open, so any new account can approve sends; there is no unsubscribe header, and suppression is not checked before a first email.$t$,
  array['Python', 'LangGraph', 'FastMCP', 'FastAPI', 'PostgreSQL', 'Celery', 'Redis', 'Next.js', 'TypeScript', 'SQLAlchemy', 'Docker', 'Prometheus', 'Grafana'],
  array['LangGraph', 'MCP', 'Human-in-the-loop', 'Celery'],
  array['agents', 'backend'],
  'https://github.com/TaufeeqAi/nexusAI',
  'Nothing is sent without a person''s approval: each draft pauses the graph on LangGraph''s interrupt() until a reviewer decides.'
)
on conflict (slug) do update set
  -- Fill only what is still empty; never touch status, ordering, or edited text.
  summary = case when public.projects.summary = '' then excluded.summary else public.projects.summary end,
  ownership = case when public.projects.ownership = '' then excluded.ownership else public.projects.ownership end,
  problem = case when public.projects.problem = '' then excluded.problem else public.projects.problem end,
  goals = case when public.projects.goals = '' then excluded.goals else public.projects.goals end,
  architecture = case
    when public.projects.architecture = '' then excluded.architecture else public.projects.architecture
  end,
  workflow = case when public.projects.workflow = '' then excluded.workflow else public.projects.workflow end,
  evaluation = case when public.projects.evaluation = '' then excluded.evaluation else public.projects.evaluation end,
  limitations = case
    when public.projects.limitations = '' then excluded.limitations else public.projects.limitations
  end,
  evidence_point = coalesce(public.projects.evidence_point, excluded.evidence_point);

-- ---------------------------------------------------------------------------
-- Next steps, key decisions and demo videos. Each fills only an empty field, so
-- text edited in the admin portal is never overwritten. Next steps follow from
-- each case study's stated limitations; they are plans, not claims.
-- ---------------------------------------------------------------------------
update public.projects
set next_steps = $t$- Run the developer platform end to end against real microVMs, not only the in-memory host.
- Get the ci workflow green, so the test suites can be cited as passing.
- Repeat the black-box isolation run on bare-metal KVM and commit its logs.
- Add the LICENSE file the package manifests already name, then publish the SDKs.
- Measure cold-start time before deciding whether a warm pool is worth building.$t$
where slug = 'agent-compute-fabric' and next_steps = '';

-- Agent Compute Fabric's decisions, from the repository's decision log (docs/DECISIONS.md).
update public.projects
set decisions = $t$Confinement is observed, not assumed (ADR-013). After launch, and before the microVM is configured, the host agent reads the VMM's state back from /proc and ends it on any mismatch; sandboxes held by a long operation are checked again on an interval. A wrong flag or a kernel difference would otherwise leave a control silently missing. The cost is a recheck interval that bounds how long a lost control can go unnoticed, and the host validates that interval at start-up.

The journal is a narrow file of its own rather than an embedded database (ADR-007). Admission needs an atomic check-and-append with one writer and crash behaviour that can be tested exhaustively, and an embedded database would be a large dependency inside a root process. The trade-off is that the whole state lives in memory, which suits one host's sandboxes.

Recovery never continues an interrupted grant (ADR-011). Continuing would need the authority, secrets and deadline of a request made to an earlier run of the host, so a pure decision table undoes the operation instead, and anything uncertain is quarantined. An interrupted create is lost work, but recovery creates no privilege and needs no secret.

Allowlisted networking fails closed (ADR-015). Each sandbox has its own network namespace with no route, and guest traffic is redirected to a relay that runs without host privilege: if the relay dies or the filter is flushed, nothing carries a packet. The accepted limit is that a TLS server name is the guest's claim, so two sites behind one allowlisted address can both be reached.

Clients never enforce (ADR-001). Every allow and deny decision happens in the Rust host; the Python client only builds requests and renders answers, so a client bug cannot widen authority. The cost is two toolchains and a schema step between them.$t$
where slug = 'agent-compute-fabric' and decisions = '';

update public.projects
set next_steps = $t$- Record full runs of the voice-pipeline and safety test suites and publish the results, so test counts can be quoted.
- Replace the evaluation API's placeholder scores with results from recorded runs.
- Re-enable the LiveKit worker in Docker Compose and test calls end to end.
- Benchmark each stage's latency with a committed script before quoting any timing.$t$
where slug = 'emma' and next_steps = '';

update public.projects
set next_steps = $t$- Get the CI workflows passing again.
- Improve answer quality until the RAGAS runs meet their thresholds.
- Implement the transfer to a human over SIP, where escalation currently stops.
- Test calls on real telephony with a real SIP number.
- Extend tracing and cost counters beyond the WebSocket path, and enforce per-tenant budgets.$t$
where slug = 'koyalai' and next_steps = '';

update public.projects
set next_steps = $t$- Bring the Kubernetes manifests up to version 3, with working in-cluster URLs from the agent to the MCP servers.
- Evaluate agent behaviour: whether the agent picks the right tool and uses its result correctly.
- Harden agent-to-agent delegation through the marketplace server, which is still experimental.$t$
where slug = 'iris' and next_steps = '';

update public.projects
set next_steps = $t$- Build a labelled question set and measure retrieval with a committed evaluation script before quoting any quality number.
- De-duplicate retrieved passages: in the demo recording, one passage fills several of the top results.
- Add a verification step that checks each answer against the passages it cites.$t$
where slug = 'pdf-rag' and next_steps = '';

update public.projects
set next_steps = $t$- Add sign-in and per-patient authorisation, so the API can serve more than one demo patient.
- Commit the end-to-end and red-team runs as logs, and run them in CI against a pinned model.
- Replace keyword consent with a structured confirmation step, and make the guardrail rail fail closed.
- Persist conversation state, and move reminders to a background worker.
- Connect one real provider API in a sandbox, so checking an action means checking an external system.$t$
where slug = 'arogya-ai' and next_steps = '';

update public.projects
set next_steps = $t$- Remove the empty placeholders, or finish them, so the repository matches its design.
- Route the pipeline through the supervisor graph, or update the design to the Celery chain the code uses.
- Wire up the scheduled jobs and the progress events, and run the existing tests in CI.
- Close registration, and add an unsubscribe header and a suppression check before any first email.
- Rate drafts for a fixed set of companies with human reviewers before quoting any quality result.$t$
where slug = 'nexus9' and next_steps = '';

-- Key decisions, from each repository's architecture decision records.
update public.projects
set decisions = $t$LangGraph is the only decision-maker (ADR-010). Agora's Conversational AI could run its own model; instead it calls the backend as a custom LLM, so one graph decides every turn and there are no competing decision loops. The cost is that the backend has to answer fast enough for a voice conversation, so a slow turn gets a short spoken filler.

Guardrails are a defence, not the authority (ADR-008). The NeMo Guardrails rail compares embeddings only, adding no model call to the voice loop, and what the agent may actually do is enforced by its tools and the approval checks rather than by the rail.

Consequential actions need explicit approval (ADR-014). A proposal is bound to a hash of its details, re-checked before it runs, and expires, so a later yes cannot approve something different from what the patient was offered.

The interface is a typed card registry (ADR-013). The agent's events can only render as one of the app's predefined cards, so no model-generated code ever runs in the app.$t$
where slug = 'arogya-ai' and decisions = '';

update public.projects
set decisions = $t$Every integration is a standalone MCP server (ADR-0001). Each one fails, scales and is reused on its own, and an agent sees only the tools it is given; the cost is more containers to run. The servers serve their metrics and health checks from inside the MCP process rather than from sidecars, so the number of containers does not double (ADR-0005).

Replies are quarantined (ADR-0003). Reply text never reaches a step that can call tools: a classifier with no tools turns it into one of seven labels, and only the label travels on, so instructions hidden in a reply cannot steer the agents.

No model writes SQL (ADR-0006). A question about the pipeline maps onto a fixed list of database views through a closed set of options, and the analytics role can only read. It answers fewer kinds of questions than free-form text-to-SQL would, but no query can be injected.$t$
where slug = 'nexus9' and decisions = '';

-- The demo video the owner published with the project (LinkedIn post, June 2025).
update public.projects
set video_url = 'https://www.linkedin.com/feed/update/urn:li:activity:7335098599212494848/'
where slug = 'pdf-rag' and video_url is null;

-- ---------------------------------------------------------------------------
-- Systems Universe pipelines (docs/universe.md). Each stage restates the case
-- study above and its ledger claims; no metrics (D9). Fills only a missing
-- config, so one edited in the admin is never overwritten.
-- ---------------------------------------------------------------------------
-- EMMA (claims emma-02 … emma-05)
update public.projects
set scene_config = $scene$
{
  "version": 1,
  "metaphor": "acoustic-rings",
  "accent": "teal",
  "layout": "linear",
  "stages": [
    { "id": "caller-audio", "label": "Caller audio", "kind": "input",
      "description": "The caller's speech arrives as a real-time audio stream." },
    { "id": "voice-activity", "label": "Voice activity detection", "kind": "process",
      "description": "webrtcvad detects when the caller is speaking, so they can interrupt the reply (barge-in)." },
    { "id": "speech-to-text", "label": "Speech to text", "kind": "model",
      "description": "Whisper Large-v3, via the Groq API, transcribes what the caller said." },
    { "id": "emergency-detector", "label": "Emergency detector", "kind": "gate",
      "description": "The LangGraph agent's entry node. Three layers, deterministic keyword and phrase checks plus semantic similarity, run before any LLM call." },
    { "id": "escalation", "label": "Escalation", "kind": "output",
      "description": "A call flagged as urgent is escalated here, before any LLM call is made." },
    { "id": "retrieval", "label": "Tenant-isolated retrieval", "kind": "store",
      "description": "Searches only the calling surgery's documents in Qdrant, chunked by section and embedded with MiniLM." },
    { "id": "rerank", "label": "Cross-encoder rerank", "kind": "model",
      "description": "A cross-encoder (bge-reranker-v2-m3) reorders the retrieved candidates." },
    { "id": "answer-drafting", "label": "Answer drafting", "kind": "model",
      "description": "An LLM drafts the reply from the retrieved context." },
    { "id": "verification", "label": "Verification", "kind": "model",
      "description": "A second LLM call checks the draft against the retrieved context and may rewrite it. It is an LLM self-check, not a guarantee of faithfulness." },
    { "id": "text-to-speech", "label": "Text to speech", "kind": "model",
      "description": "Kokoro TTS speaks the reply." },
    { "id": "spoken-reply", "label": "Spoken reply", "kind": "output",
      "description": "The reply streams back to the caller, who can interrupt it at any point." }
  ],
  "edges": [
    { "from": "caller-audio", "to": "voice-activity" },
    { "from": "voice-activity", "to": "speech-to-text" },
    { "from": "speech-to-text", "to": "emergency-detector" },
    { "from": "emergency-detector", "to": "escalation", "variant": "alert" },
    { "from": "emergency-detector", "to": "retrieval" },
    { "from": "retrieval", "to": "rerank" },
    { "from": "rerank", "to": "answer-drafting" },
    { "from": "answer-drafting", "to": "verification" },
    { "from": "verification", "to": "text-to-speech" },
    { "from": "text-to-speech", "to": "spoken-reply" }
  ]
}
$scene$::jsonb
where slug = 'emma' and scene_config is null;

-- Agent Compute Fabric (claims acf-01 … acf-05, acf-07, acf-08; acf-10 stated as a limitation)
update public.projects
set scene_config = $scene$
{
  "version": 1,
  "metaphor": "compute-lattice",
  "accent": "periwinkle",
  "layout": "linear",
  "stages": [
    { "id": "agent", "label": "Agent", "kind": "input",
      "description": "An AI agent that needs to run the code it wrote. Generated code is untrusted by definition: it can be wrong, and it can be steered by a prompt injection." },
    { "id": "mcp-server", "label": "MCP server", "kind": "tool",
      "description": "Exposes the sandbox as 16 MCP tools, so an agent drives it through the same protocol it uses for its other tools." },
    { "id": "developer", "label": "Developer", "kind": "input",
      "description": "Developers reach the same operations through the REST API, the SDKs or the CLI." },
    { "id": "developer-platform", "label": "REST API, SDKs and CLI", "kind": "process",
      "description": "A REST API described by an OpenAPI document and checked by a conformance suite, Python and TypeScript SDKs (not yet published to a package registry), and a CLI." },
    { "id": "host-agent", "label": "Rust host agent", "kind": "process",
      "description": "Written in Rust, it drives Firecracker through its API. The platform in front of it has so far run only against an in-memory host, not end to end against real microVMs." },
    { "id": "journal", "label": "Write-ahead journal", "kind": "store",
      "description": "Every lifecycle operation is written here first. After a crash, a recovery decision table decides what happens to each sandbox from its last journaled state, so an interrupted operation is not silently lost." },
    { "id": "jailer", "label": "Jailer", "kind": "gate",
      "description": "Each microVM starts under Firecracker's jailer: chroot, a PID namespace, cgroup v2, a per-VM user id and seccomp." },
    { "id": "confinement-check", "label": "Confinement check", "kind": "gate",
      "description": "After start-up the host agent reads the applied confinement back from /proc and verifies it, rather than trusting the configuration. A test forbids running with seccomp disabled." },
    { "id": "microvm", "label": "Firecracker microVM", "kind": "process",
      "description": "The untrusted code runs here, never directly on the host: a microVM gives each run its own kernel behind hardware virtualisation." },
    { "id": "snapshot", "label": "Snapshot and restore", "kind": "store",
      "description": "A sandbox can be snapshotted and restored." },
    { "id": "network-policy", "label": "Network policy", "kind": "gate",
      "description": "Each sandbox gets either no network or an explicit egress allowlist." },
    { "id": "egress-relay", "label": "Egress relay", "kind": "output",
      "description": "Allowlisted traffic is redirected with nftables to a relay that only forwards to permitted destinations." }
  ],
  "edges": [
    { "from": "agent", "to": "mcp-server" },
    { "from": "mcp-server", "to": "host-agent" },
    { "from": "developer", "to": "developer-platform" },
    { "from": "developer-platform", "to": "host-agent" },
    { "from": "host-agent", "to": "journal" },
    { "from": "journal", "to": "jailer" },
    { "from": "jailer", "to": "confinement-check" },
    { "from": "confinement-check", "to": "microvm" },
    { "from": "microvm", "to": "snapshot", "variant": "branch" },
    { "from": "microvm", "to": "network-policy" },
    { "from": "network-policy", "to": "egress-relay" }
  ]
}
$scene$::jsonb
where slug = 'agent-compute-fabric' and scene_config is null;

-- KoyalAI (claims koyal-02, koyal-03, koyal-05 … koyal-07). The case study lists the
-- graph's parts without their order; the order follows backend/agents/graph.py.
update public.projects
set scene_config = $scene$
{
  "version": 1,
  "metaphor": "braided-ribbons",
  "accent": "periwinkle",
  "layout": "linear",
  "stages": [
    { "id": "phone-call", "label": "Phone call", "kind": "input",
      "description": "Calls arrive over LiveKit SIP: inbound calls, or the outbound dialer's campaigns. Tested only in a local, simulated environment; the SIP number is a placeholder." },
    { "id": "speech-to-text", "label": "Speech to text", "kind": "model",
      "description": "Sarvam AI transcribes the caller's speech." },
    { "id": "language-detection", "label": "Language detection", "kind": "process",
      "description": "The graph's first node. The detected language is updated on every utterance, so the agent follows a caller who switches between Hindi, English and Hinglish mid-call." },
    { "id": "input-guardrails", "label": "Input guardrails", "kind": "gate",
      "description": "NeMo input guardrails check what the caller said." },
    { "id": "emergency-detector", "label": "Emergency detector", "kind": "gate",
      "description": "A multilingual emergency detector recognises distress in Hindi, English and Hinglish." },
    { "id": "escalation", "label": "Escalation", "kind": "output",
      "description": "Answers with an escalation response in the caller's language. It stops there: transfer to a human over SIP is not implemented." },
    { "id": "translation-bridge", "label": "Translation bridge", "kind": "process",
      "description": "Translates the caller's words into English for retrieval and the language model." },
    { "id": "retrieval", "label": "Cross-lingual retrieval", "kind": "store",
      "description": "LaBSE, a language-agnostic sentence encoder, with vectors in Qdrant isolated per tenant, so a Hindi question can match an English document and each tenant searches only its own data. In this pipeline it searches with the English translation, or the original words when there is none." },
    { "id": "answer-drafting", "label": "Answer drafting", "kind": "model",
      "description": "The configured language model, Llama 3.3 70B hosted on Groq, drafts an English answer from the retrieved context." },
    { "id": "verification", "label": "Verification", "kind": "model",
      "description": "A second LLM call checks the answer against the retrieved context. It is advisory: the reply continues either way." },
    { "id": "reply-translation", "label": "Reply translation", "kind": "process",
      "description": "The English answer is translated back into the caller's language." },
    { "id": "output-guardrails", "label": "Output guardrails", "kind": "gate",
      "description": "NeMo output guardrails check the reply before it is spoken." },
    { "id": "text-to-speech", "label": "Text to speech", "kind": "model",
      "description": "Sarvam AI speaks the reply." },
    { "id": "spoken-reply", "label": "Spoken reply", "kind": "output",
      "description": "The reply goes back to the caller over LiveKit SIP." }
  ],
  "edges": [
    { "from": "phone-call", "to": "speech-to-text" },
    { "from": "speech-to-text", "to": "language-detection" },
    { "from": "language-detection", "to": "input-guardrails" },
    { "from": "input-guardrails", "to": "emergency-detector" },
    { "from": "emergency-detector", "to": "escalation", "variant": "alert" },
    { "from": "emergency-detector", "to": "translation-bridge" },
    { "from": "translation-bridge", "to": "retrieval" },
    { "from": "retrieval", "to": "answer-drafting" },
    { "from": "answer-drafting", "to": "verification" },
    { "from": "verification", "to": "reply-translation" },
    { "from": "reply-translation", "to": "output-guardrails" },
    { "from": "output-guardrails", "to": "text-to-speech" },
    { "from": "text-to-speech", "to": "spoken-reply" }
  ]
}
$scene$::jsonb
where slug = 'koyalai' and scene_config is null;

-- Iris (claims iris-01, iris-03, iris-04 as experimental, iris-06)
update public.projects
set scene_config = $scene$
{
  "version": 1,
  "metaphor": "tool-hub",
  "accent": "teal",
  "layout": "fan-out",
  "stages": [
    { "id": "interface", "label": "Streamlit interface", "kind": "input",
      "description": "Where agents are created and chatted with, on top of the FastAPI backend." },
    { "id": "agent-api", "label": "FastAPI backend", "kind": "process",
      "description": "Creates agents from their JSON configuration and passes each message to the agent it is for." },
    { "id": "agent", "label": "LangGraph agent", "kind": "model",
      "description": "Loads the tools the MCP servers expose and runs a tool-calling loop: the model picks a tool, the call goes to the server that provides it, and the result comes back to the graph." },
    { "id": "mcp-client", "label": "MCP client", "kind": "process",
      "description": "LangChain's MultiServerMCPClient connects the agent to every MCP server." },
    { "id": "discord", "label": "Discord", "kind": "tool",
      "description": "A custom FastMCP server for Discord." },
    { "id": "telegram", "label": "Telegram", "kind": "tool",
      "description": "A custom FastMCP server for Telegram." },
    { "id": "finance", "label": "Finance", "kind": "tool",
      "description": "A custom FastMCP server for finance." },
    { "id": "web-search", "label": "Web search", "kind": "tool",
      "description": "A custom FastMCP server for web search." },
    { "id": "rag", "label": "RAG", "kind": "tool",
      "description": "A custom FastMCP server for retrieval, backed by ChromaDB with MiniLM embeddings." },
    { "id": "marketplace", "label": "Marketplace", "kind": "tool",
      "description": "Experimental, added in version 3: an MCP server through which one agent can delegate work to another." },
    { "id": "answer", "label": "Answer", "kind": "output",
      "description": "Each tool result comes back to the graph, and the loop continues until the agent can answer." }
  ],
  "edges": [
    { "from": "interface", "to": "agent-api" },
    { "from": "agent-api", "to": "agent" },
    { "from": "agent", "to": "mcp-client" },
    { "from": "mcp-client", "to": "discord" },
    { "from": "mcp-client", "to": "telegram" },
    { "from": "mcp-client", "to": "finance" },
    { "from": "mcp-client", "to": "web-search" },
    { "from": "mcp-client", "to": "rag" },
    { "from": "mcp-client", "to": "marketplace", "variant": "branch" },
    { "from": "discord", "to": "answer" },
    { "from": "telegram", "to": "answer" },
    { "from": "finance", "to": "answer" },
    { "from": "web-search", "to": "answer" },
    { "from": "rag", "to": "answer" }
  ]
}
$scene$::jsonb
where slug = 'iris' and scene_config is null;

-- Multi-Agentic PDF RAG (claims rag-01, rag-04, rag-08)
update public.projects
set scene_config = $scene$
{
  "version": 1,
  "metaphor": "document-stack",
  "accent": "periwinkle",
  "layout": "converge",
  "stages": [
    { "id": "pdf-upload", "label": "PDF upload", "kind": "input",
      "description": "PDFs are uploaded through the Streamlit interface to the FastAPI backend." },
    { "id": "ingestion", "label": "Ingestion agent", "kind": "process",
      "description": "Extracts and chunks the PDF text." },
    { "id": "embedding", "label": "Embedding agent", "kind": "model",
      "description": "Encodes the chunks with SentenceTransformers into Qdrant." },
    { "id": "qdrant", "label": "Qdrant", "kind": "store",
      "description": "Holds the encoded chunks, ready for retrieval." },
    { "id": "question", "label": "Question", "kind": "input",
      "description": "A question about the uploaded PDFs, asked in the Streamlit interface." },
    { "id": "retrieval", "label": "Retrieval agent", "kind": "process",
      "description": "Finds the most relevant chunks for the question." },
    { "id": "answer-agent", "label": "Answer agent", "kind": "model",
      "description": "Writes the response with a Groq-hosted Llama model. It is the only step that calls a language model, and there is no verification step." },
    { "id": "answer", "label": "Answer with sources", "kind": "output",
      "description": "The Show Sources panel lists each retrieved chunk with its file, page, snippet and score, so an answer can be traced back to the text it used." }
  ],
  "edges": [
    { "from": "pdf-upload", "to": "ingestion" },
    { "from": "ingestion", "to": "embedding" },
    { "from": "embedding", "to": "qdrant" },
    { "from": "qdrant", "to": "retrieval" },
    { "from": "question", "to": "retrieval" },
    { "from": "retrieval", "to": "answer-agent" },
    { "from": "answer-agent", "to": "answer" }
  ]
}
$scene$::jsonb
where slug = 'pdf-rag' and scene_config is null;

-- Arogya AI (claims arogya-01, 06, 10, 15–18 and 20, and 22, 23 and 29 as reworded)
update public.projects
set scene_config = $scene$
{
  "version": 1,
  "metaphor": "acoustic-rings",
  "accent": "periwinkle",
  "layout": "linear",
  "stages": [
    { "id": "patient-speech", "label": "Patient speaks", "kind": "input",
      "description": "The patient talks to the companion in Hindi, Hinglish or English, in the web app or the Android build. The microphone stays muted until the greeting ends." },
    { "id": "speech-recognition", "label": "Agora speech recognition", "kind": "model",
      "description": "Agora's Conversational AI transcribes the speech, detects when the patient has finished, and sends each turn to the backend as a call to a custom LLM endpoint." },
    { "id": "typed-message", "label": "Typed message", "kind": "input",
      "description": "Patients can also type. A typed message joins the same pipeline, and the reply comes back as text instead of speech." },
    { "id": "reply-language", "label": "Reply language", "kind": "process",
      "description": "Word lists choose English, Roman Hinglish or Devanagari for this turn's reply, including English that speech recognition wrote in Devanagari. A saved preference takes precedence." },
    { "id": "safety-check", "label": "Emergency and safety check", "kind": "gate",
      "description": "Emergency patterns in three scripts, then an embeddings-only NeMo Guardrails rail for dose changes, diagnoses, another patient's data and jailbreaks. Neither calls the model." },
    { "id": "fixed-response", "label": "Fixed reply", "kind": "output",
      "description": "An emergency gets a fixed instruction to call 112 and an emergency card in the app; a blocked request gets a pre-written refusal." },
    { "id": "agent", "label": "LangGraph agent", "kind": "model",
      "description": "Gemini Flash-Lite, with fallbacks, chooses among 18 typed tools, under a prompt that rules out diagnosis and keeps spoken replies short." },
    { "id": "health-memory", "label": "Health memory", "kind": "store",
      "description": "Confirmed observations, lab reports and medicines in PostgreSQL, with Qdrant for document search. Comparisons only match the same test in the same unit, and answers link to their source." },
    { "id": "approval", "label": "Patient approval", "kind": "gate",
      "description": "A proposed booking, refill, share or reminder is stored with a hash of its details and a ten-minute expiry. It runs once, after the patient says yes in a later turn or taps approve." },
    { "id": "simulated-services", "label": "Simulated clinic and pharmacy", "kind": "tool",
      "description": "Approved actions run against simulations inside the backend: a slot check and booking, a sandbox pharmacy order, a seven-day share grant, or medicine reminders." },
    { "id": "output-check", "label": "Output check", "kind": "gate",
      "description": "Dose-change or diagnosis wording in the final reply is replaced with a referral to the patient's doctor." },
    { "id": "spoken-reply", "label": "Spoken reply", "kind": "output",
      "description": "The reply streams back in whole sentences, with units spelled out and Hindi numbers and times, and Agora speaks it with Murf's Falcon voices. The app shows the turn as cards." }
  ],
  "edges": [
    { "from": "patient-speech", "to": "speech-recognition" },
    { "from": "speech-recognition", "to": "reply-language" },
    { "from": "typed-message", "to": "reply-language" },
    { "from": "reply-language", "to": "safety-check" },
    { "from": "safety-check", "to": "fixed-response", "variant": "alert" },
    { "from": "safety-check", "to": "agent" },
    { "from": "agent", "to": "health-memory", "variant": "branch" },
    { "from": "agent", "to": "approval", "variant": "branch" },
    { "from": "approval", "to": "simulated-services", "variant": "branch" },
    { "from": "agent", "to": "output-check" },
    { "from": "output-check", "to": "spoken-reply" }
  ]
}
$scene$::jsonb
where slug = 'arogya-ai' and scene_config is null;

-- NEXUS9 (claims nexus-06, 08, 09 and 11, and 10, 12, 15 and 21 as reworded)
update public.projects
set scene_config = $scene$
{
  "version": 1,
  "metaphor": "tool-hub",
  "accent": "periwinkle",
  "layout": "linear",
  "stages": [
    { "id": "lead-intake", "label": "Lead added", "kind": "input",
      "description": "An operator adds a company in the Next.js dashboard, or starts a campaign. FastAPI writes the lead to PostgreSQL and queues the research task." },
    { "id": "website-research", "label": "Website research", "kind": "tool",
      "description": "The research agent reads the company's site through MCP tools that look for technical, SEO, performance and UX gaps, careers pages, social proof and pricing. A cached profile is reused." },
    { "id": "company-profile", "label": "Company profile", "kind": "model",
      "description": "A model turns the findings into a profile that maps each gap to a service the agency sells. Calls fail over between Anthropic, Groq and OpenAI." },
    { "id": "fit-scoring", "label": "Fit scoring", "kind": "model",
      "description": "The model scores the lead's fit from 0 to 1, mainly on fixable gaps and matching services. If the call fails, a rule-based score is used instead." },
    { "id": "qualification", "label": "Qualified?", "kind": "gate",
      "description": "Only a lead the scorer recommends, with a score of at least 0.5, goes on to drafting." },
    { "id": "disqualified", "label": "Disqualified", "kind": "output",
      "description": "The pipeline stops, and the lead is marked disqualified." },
    { "id": "draft", "label": "Personalised draft", "kind": "model",
      "description": "The drafter writes a cold email from the research and the best-matched services, retrying up to three times when a guardrail flags banned patterns. A fixed template is the last resort." },
    { "id": "human-approval", "label": "Human approval", "kind": "gate",
      "description": "The draft is saved with a 24-hour expiry, and the graph pauses on LangGraph's interrupt(). A reviewer approves or rejects it in the dashboard; the decision locks the row and is idempotent." },
    { "id": "rejected", "label": "Rejected or expired", "kind": "output",
      "description": "Nothing is sent: the draft is closed, and the lead stops here." },
    { "id": "email-send", "label": "Email sent", "kind": "tool",
      "description": "Only an approval dispatches the send: a rate check, then the email MCP server sends it over SMTP within a per-mailbox daily cap." },
    { "id": "reply-received", "label": "Reply received", "kind": "process",
      "description": "Reply webhooks hash each message to drop duplicates, store only the hash, and queue the text for classification." },
    { "id": "reply-classifier", "label": "Reply classifier", "kind": "model",
      "description": "Rules first, then a model with no tools, sort the reply into one of seven labels. Anything else becomes other, and later steps see only the label." },
    { "id": "follow-up", "label": "Follow-up from the label", "kind": "process",
      "description": "The label alone decides the CRM update: a status change, suppression, or advancing the cadence counter." },
    { "id": "suppressed", "label": "Suppressed or halted", "kind": "output",
      "description": "Unsubscribe and hostile replies suppress the lead; not-interested and out-of-scope replies halt the cadence." },
    { "id": "person-handoff", "label": "Handed to a person", "kind": "output",
      "description": "Interested replies and questions stop the automation; interested leads also get calendar availability, and a person takes the conversation from there." }
  ],
  "edges": [
    { "from": "lead-intake", "to": "website-research" },
    { "from": "website-research", "to": "company-profile" },
    { "from": "company-profile", "to": "fit-scoring" },
    { "from": "fit-scoring", "to": "qualification" },
    { "from": "qualification", "to": "disqualified", "variant": "alert" },
    { "from": "qualification", "to": "draft" },
    { "from": "draft", "to": "human-approval" },
    { "from": "human-approval", "to": "rejected", "variant": "alert" },
    { "from": "human-approval", "to": "email-send" },
    { "from": "email-send", "to": "reply-received" },
    { "from": "reply-received", "to": "reply-classifier" },
    { "from": "reply-classifier", "to": "follow-up" },
    { "from": "follow-up", "to": "person-handoff" },
    { "from": "follow-up", "to": "suppressed", "variant": "alert" }
  ]
}
$scene$::jsonb
where slug = 'nexus9' and scene_config is null;

-- Which case study demonstrates which tool (rendered on the homepage and /about).
insert into public.project_skills (project_id, skill_id)
select p.id, s.id
from (values
  ('LangGraph', 'emma'), ('LangGraph', 'koyalai'), ('LangGraph', 'iris'),
  ('LangChain', 'iris'),
  ('Agno', 'pdf-rag'),
  ('MCP / FastMCP', 'agent-compute-fabric'), ('MCP / FastMCP', 'iris'),
  ('Firecracker', 'agent-compute-fabric'),
  ('NeMo Guardrails', 'koyalai'),
  ('LiveKit', 'emma'), ('LiveKit', 'koyalai'),
  ('Whisper', 'emma'),
  ('Kokoro TTS', 'emma'),
  ('Sarvam AI', 'koyalai'),
  ('Qdrant', 'emma'), ('Qdrant', 'koyalai'), ('Qdrant', 'pdf-rag'),
  ('ChromaDB', 'iris'),
  ('SentenceTransformers', 'pdf-rag'),
  ('LaBSE', 'koyalai'),
  ('Cross-encoder reranking', 'emma'),
  ('Python', 'agent-compute-fabric'), ('Python', 'emma'), ('Python', 'koyalai'), ('Python', 'iris'),
  ('Python', 'pdf-rag'),
  ('Rust', 'agent-compute-fabric'),
  ('FastAPI', 'emma'), ('FastAPI', 'koyalai'), ('FastAPI', 'iris'), ('FastAPI', 'pdf-rag'),
  ('Docker', 'iris'), ('Docker', 'pdf-rag'),
  ('Kubernetes (KinD)', 'iris'),
  ('Redis', 'koyalai'),
  ('Langfuse', 'emma'), ('Langfuse', 'koyalai'),
  ('Prometheus / Grafana', 'koyalai'),
  ('RAGAS / DeepEval', 'emma'),
  -- The two drafts: these links show only once a project is published.
  ('LangGraph', 'arogya-ai'), ('LangChain', 'arogya-ai'), ('NeMo Guardrails', 'arogya-ai'),
  ('Qdrant', 'arogya-ai'), ('Python', 'arogya-ai'), ('FastAPI', 'arogya-ai'), ('Redis', 'arogya-ai'),
  ('Docker', 'arogya-ai'),
  ('LangGraph', 'nexus9'), ('LangChain', 'nexus9'), ('MCP / FastMCP', 'nexus9'), ('Python', 'nexus9'),
  ('FastAPI', 'nexus9'), ('Docker', 'nexus9'), ('Redis', 'nexus9'), ('Prometheus / Grafana', 'nexus9')
) as v (skill_name, project_slug)
join public.skills s on s.name = v.skill_name
join public.projects p on p.slug = v.project_slug
on conflict (project_id, skill_id) do nothing;
