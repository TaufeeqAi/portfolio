/**
 * Local project seed used until the Supabase `projects` table exists (Phase 4).
 * Wording must trace to the claims ledger (docs/internal, kept local). No performance or quality
 * metrics at launch (decision D9).
 */
export type ProjectSummary = {
  slug: string;
  title: string;
  category: string;
  tagline: string;
  tags: readonly string[];
  repoUrl: string;
};

export const projects: readonly ProjectSummary[] = [
  {
    slug: "agent-compute-fabric",
    title: "Agent Compute Fabric",
    category: "Agent infrastructure",
    tagline:
      "A Firecracker microVM sandbox for agent-generated code — jailed, verified, crash-safe, and reachable over REST, MCP, and SDKs.",
    tags: ["Rust", "Firecracker", "MCP", "Python", "TypeScript"],
    repoUrl: "https://github.com/TaufeeqAi/agent-compute-fabric",
  },
  {
    slug: "emma",
    title: "EMMA",
    category: "Voice AI · Safety",
    tagline:
      "A multi-tenant voice receptionist prototype that escalates emergencies before any LLM call.",
    tags: ["LangGraph", "LiveKit", "Qdrant", "FastAPI"],
    repoUrl: "https://github.com/TaufeeqAi/Emma",
  },
  {
    slug: "koyalai",
    title: "KoyalAI",
    category: "Multilingual voice AI",
    tagline:
      "A Hindi, English, and Hinglish voice pipeline with cross-lingual, tenant-isolated retrieval.",
    tags: ["LangGraph", "LaBSE", "Sarvam AI", "LiveKit SIP"],
    repoUrl: "https://github.com/TaufeeqAi/koyal-ai",
  },
  {
    slug: "iris",
    title: "Iris",
    category: "Multi-agent · MCP",
    tagline:
      "LangGraph agents calling custom FastMCP servers for Discord, Telegram, finance, web search, and RAG.",
    tags: ["LangGraph", "FastMCP", "Kubernetes", "ChromaDB"],
    repoUrl: "https://github.com/TaufeeqAi/Iris-v3",
  },
  {
    slug: "pdf-rag",
    title: "Multi-Agentic PDF RAG",
    category: "Retrieval",
    tagline:
      "PDF question answering split into ingestion, embedding, retrieval, and answer agents, with source citations.",
    tags: ["Agno", "Qdrant", "FastAPI", "Streamlit"],
    repoUrl: "https://github.com/TaufeeqAi/multi-agentic-rag-2.0",
  },
];

export function getProject(slug: string): ProjectSummary | undefined {
  return projects.find((project) => project.slug === slug);
}

export function isKnownProjectSlug(slug: string): boolean {
  return projects.some((project) => project.slug === slug);
}
