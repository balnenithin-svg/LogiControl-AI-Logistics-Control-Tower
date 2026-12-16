# LogiControl – AI Logistics Control Tower

LogiControl is an AI-assisted logistics operations platform designed to help logistics teams manage shipments, investigate delivery exceptions, and retrieve approved operational knowledge.

## Project Overview

The platform is designed around four internal roles:

- **Admin** – administrative access and oversight.
- **Operations** – shipment operations and investigation.
- **Dispatcher** – dispatch and delivery coordination.
- **Customer Support** – customer-facing shipment assistance.

The project combines a logistics dashboard with an AI-powered retrieval workflow. Internal operational access is intended to remain separate from public customer tracking.

## Technology Stack

- **Frontend:** React, TypeScript, Vite
- **Backend integration:** Express API routes
- **Database and authentication:** Supabase
- **AI and retrieval:** Gemini-based generation and logistics knowledge retrieval
- **Testing:** TypeScript test scripts and Vite production build

## RAG Workflow

The intended retrieval-augmented generation workflow is:

1. An authenticated user submits a logistics question.
2. The application checks the user's role and validates the request.
3. Relevant approved logistics knowledge is retrieved.
4. The retrieved context is used to prepare a response.
5. The application returns the answer and available source information.
6. If relevant information is unavailable, the assistant should communicate that limitation rather than inventing an SOP answer.

The current retrieval implementation includes a local lexical and synonym-based retrieval path. A deployed hybrid-search database schema does not, by itself, mean that the live application is using vector retrieval.

## API Integration

The frontend integrates with a separate RAG backend.

- **RAG endpoint:** `/api/ai/rag-query`
- **Backend repository:** https://github.com/balnenithin-svg/LogiControl-RoleBased-RAG
- **Backend deployment:** https://web-production-33eeb1bb.up.railway.app

The frontend repository is:

https://github.com/balnenithin-svg/LogiControl-AI-Logistics-Control-Tower

## V0.4 – Authentication and Role-Guard Improvements

The following changes are present in the current local working tree:

- Added an authentication requirement before submitting a RAG query through the Supabase service.
- Updated the operations query guard to allow Admin queries without the non-Admin topic restrictions.
- Expanded role-specific assistant guard tests to cover allowed questions, cross-role redirects, unrelated questions, and mixed-role attempts.

### Verified local checks

**Role-specific assistant guard test**

Command:

`npx tsx scripts/test_role_specific_assistant_guards.ts`

Observed result: passed, covering 27 allowed questions, 9 non-Admin cross-role redirects, 3 unrelated declines, and 3 non-Admin mixed-role or rephrased attempts.

**Production build**

Command:

`npm.cmd run build`

Observed result: Vite production build completed successfully. Vite reported a large JavaScript chunk warning; this was a warning, not a build failure.

## Known Limitations and Pending Work

- Live Supabase login still requires a valid public anon/publishable key in the deployment configuration. Never put a service-role key in browser configuration.
- The active local lexical retrieval path can miss some natural-language paraphrases.
- Hybrid vector-search infrastructure should not be described as the active retrieval path until the application is verified to call it.
- Gemini generation may use a deterministic fallback; this behavior should be made visible and tested.
- Live authentication, deployed RAG behavior, and the remaining notification test failures require further verification.

## Running Locally

### Prerequisites

- Node.js
- npm
- Valid application configuration

### Setup

```bash
npm install
```

Configure the required environment variables using the project's environment example. Do not commit secrets or share private keys.

Start the development server:

```bash
npm run dev
```

Create a production build:

```bash
npm run build
```

## Project Links

- **AI Studio:** https://ai.studio/apps/54d534b9-d8cb-49d8-b9ad-6558e29d3842
- **Frontend GitHub:** https://github.com/balnenithin-svg/LogiControl-AI-Logistics-Control-Tower
- **Backend GitHub:** https://github.com/balnenithin-svg/LogiControl-RoleBased-RAG
- **Backend deployment:** https://web-production-33eeb1bb.up.railway.app

## Contribution and Evidence

Document individual contributions separately from shared team implementation. Include only work that can be supported by source changes, test output, or deployment evidence.

Recommended evidence for the V0.4 resubmission:

- Authenticated RAG question and answer
- Retrieved source references and relevance scores
- No-relevant-knowledge response
- Authentication and validation error handling
- Role-specific assistant behavior
- Production build and test outputs
