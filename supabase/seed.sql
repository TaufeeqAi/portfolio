-- Starter content (public information only). Idempotent and non-destructive:
-- re-running never overwrites rows edited through the admin portal.
-- Test fixtures do NOT belong here — they live inside pgTAP transactions.
-- Wording follows the internal claims ledger: no performance metrics (D9).

insert into public.profile (id, name, headline, summary, location)
values (
  1,
  'Taufeeq Ahmad',
  'AI Engineer · Agentic AI · Full-Stack AI Developer',
  'I build complete AI systems — voice pipelines, retrieval, multi-agent orchestration, and the infrastructure around them.',
  'India'
)
on conflict (id) do nothing;

insert into public.site_settings (key, value_json)
values
  ('sections', '{"experience": false, "writing": false, "universe": false}'::jsonb),
  ('seo', '{"titleSuffix": "Taufeeq Ahmad"}'::jsonb)
on conflict (key) do nothing;

insert into public.social_links (label, url, icon_key, sort_order)
select v.label, v.url, v.icon_key, v.sort_order
from (values
  ('GitHub', 'https://github.com/TaufeeqAi', 'github', 1),
  ('LinkedIn', 'https://www.linkedin.com/in/taufeeq-ahmed', 'linkedin', 2)
) as v (label, url, icon_key, sort_order)
where not exists (select 1 from public.social_links s where s.icon_key = v.icon_key);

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
  ('backend', 'Kubernetes (KinD)', 5), ('backend', 'Langfuse', 6), ('backend', 'Prometheus / Grafana', 7),
  ('backend', 'RAGAS / DeepEval', 8)
) as v (category_slug, name, sort_order)
join public.skill_categories c on c.slug = v.category_slug
on conflict (category_id, name) do nothing;

insert into public.projects
  (slug, status, featured, sort_order, title, category, tagline, tech_stack, tags, capability_groups, repo_url)
values
  ('agent-compute-fabric', 'draft', true, 1, 'Agent Compute Fabric', 'Agent infrastructure',
    'A Firecracker microVM sandbox for agent-generated code — jailed, verified, crash-safe, and reachable over REST, MCP, and SDKs.',
    array['Rust', 'Firecracker', 'Python', 'TypeScript', 'MCP'], array['Rust', 'Firecracker', 'MCP', 'Python', 'TypeScript'],
    array['agents', 'backend'], 'https://github.com/TaufeeqAi/agent-compute-fabric'),
  ('emma', 'draft', false, 2, 'EMMA', 'Voice AI · Safety',
    'A multi-tenant voice receptionist prototype that escalates emergencies before any LLM call.',
    array['Python', 'FastAPI', 'LangGraph', 'LiveKit', 'Qdrant', 'Whisper', 'Kokoro TTS', 'Next.js'],
    array['LangGraph', 'LiveKit', 'Qdrant', 'FastAPI'],
    array['voice', 'retrieval', 'agents'], 'https://github.com/TaufeeqAi/Emma'),
  ('koyalai', 'draft', false, 3, 'KoyalAI', 'Multilingual voice AI',
    'A Hindi, English, and Hinglish voice pipeline with cross-lingual, tenant-isolated retrieval.',
    array['Python', 'FastAPI', 'LangGraph', 'LiveKit', 'Sarvam AI', 'LaBSE', 'Qdrant', 'Redis'],
    array['LangGraph', 'LaBSE', 'Sarvam AI', 'LiveKit SIP'],
    array['voice', 'retrieval', 'backend'], 'https://github.com/TaufeeqAi/koyal-ai'),
  ('iris', 'draft', false, 4, 'Iris', 'Multi-agent · MCP',
    'LangGraph agents calling custom FastMCP servers for Discord, Telegram, finance, web search, and RAG.',
    array['Python', 'FastAPI', 'LangGraph', 'FastMCP', 'Kubernetes', 'ChromaDB', 'Streamlit'],
    array['LangGraph', 'FastMCP', 'Kubernetes', 'ChromaDB'],
    array['agents', 'backend'], 'https://github.com/TaufeeqAi/Iris-v3'),
  ('pdf-rag', 'draft', false, 5, 'Multi-Agentic PDF RAG', 'Retrieval',
    'PDF question answering split into ingestion, embedding, retrieval, and answer agents, with source citations.',
    array['Python', 'FastAPI', 'Agno', 'Qdrant', 'SentenceTransformers', 'Streamlit', 'Docker'],
    array['Agno', 'Qdrant', 'FastAPI', 'Streamlit'],
    array['retrieval', 'agents'], 'https://github.com/TaufeeqAi/multi-agentic-rag-2.0')
on conflict (slug) do nothing;
