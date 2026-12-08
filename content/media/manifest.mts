import type { MediaEntry } from "../../scripts/lib/media.mts";

/**
 * The portfolio's media library: images for project galleries, with the alt
 * text and caption each one is published with. `pnpm media:sync` uploads them;
 * media added in the admin portal are separate and never touched.
 *
 * Every image must be genuine and traceable: `source` says where it came from.
 * The frames below come from the owner's own demo recordings, cropped to the
 * application window, and were checked to show no credentials or private chats.
 */
export const MEDIA: readonly MediaEntry[] = [
  {
    project: "pdf-rag",
    file: "pdf-rag-show-sources.webp",
    kind: "image",
    alt: "The Streamlit interface after a question about RAG-MCP: the answer, then the expanded Show Sources panel listing five retrieved passages from RAG_MCP.pdf, each with its page number and similarity score.",
    caption:
      "Show Sources lists the file, page, snippet and score behind an answer. In this run, one passage fills four of the five results. Frame from the demo recording, June 2025.",
    source: "LinkedIn demo video, activity 7335098599212494848, at 4:37",
  },
  {
    project: "pdf-rag",
    file: "pdf-rag-api-docs.webp",
    kind: "image",
    alt: "The backend's interactive API documentation, titled Multi-Agentic RAG, listing three endpoints: POST /upload to upload and ingest PDF files, GET /query to ask a question, and GET /status to report how many vectors are indexed.",
    caption:
      "The FastAPI backend: upload, query and status endpoints. Frame from the demo recording, June 2025.",
    source: "LinkedIn demo video, activity 7335098599212494848, at 4:58",
  },
  {
    project: "iris",
    file: "iris-create-agent.webp",
    kind: "image",
    alt: "The Iris agent console's Create New Agent page. A JSON configuration file, agent_y.json, has been uploaded and confirmed, and the form below shows the agent's name, AgentY, and its bio.",
    caption:
      "Agents are created from a JSON configuration file or from the form. Frame from the demo recording, July 2025.",
    source: "LinkedIn demo video, activity 7353405315322712064, at 7:45",
  },
  {
    project: "iris",
    file: "iris-agent-chat.webp",
    kind: "image",
    alt: "A chat with the default agent in the Iris console. It answers three questions in turn: the current weather in Noida, the current stock price of Google, and recent news about agentic AI.",
    caption:
      "The default agent answering through its tools: weather, stock price and news lookups. Frame from the demo recording, July 2025.",
    source: "LinkedIn demo video, activity 7353405315322712064, at 4:40",
  },
];
