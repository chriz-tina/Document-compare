# AXIS AI — Document Comparison & Analysis Module

A standalone, full-stack **Document Comparison and Analysis Module** built for the **AXIS AI** intelligent office productivity platform. Upload one to three PDF or DOCX documents, inspect them side by side with synchronized scrolling and color-coded change highlights, navigate pairwise or three-way differences, and ask natural-language questions grounded in your documents.

---

## Implemented Features

- **AXIS AI Workspace UI**: Mint-green and sage-green layout with navigation sidebar, Recent Chats sidebar, three document upload cards, Changes sidebar, dynamic side-by-side document viewers, and conversational AI workspace.
- **Persistent Conversations (SQLite)**: Create, search, rename, switch, and delete independent conversations. Each conversation isolates its own uploaded documents, messages, and comparison results across browser refreshes and backend restarts.
- **One-to-Three Document Upload**: Drag-and-drop, card upload, or chat attachment upload for PDF and DOCX files (max 3 documents per conversation, 25 MB default limit). Supports replacing/removing documents and rejects unsupported, empty, or password-protected files.
- **Dynamic Document Viewers**:
  - 1 document: single viewer for reading, Q&A, and summarization.
  - 2 documents: two side-by-side viewers with pairwise comparison.
  - 3 documents: three side-by-side viewers with pairwise (`A → B`, `B → C`, `A → C`) and chronological (`All Three Versions`) comparison.
  - Includes page navigation, zoom in/out, fullscreen modal, synchronized scrolling toggle, and PDF page image rendering with bounding-box change overlays.
- **Deterministic Comparison Engine**: Block/paragraph alignment and word-level diffing using `difflib.SequenceMatcher` to accurately detect **Additions** (`#DCFCE7`), **Deletions** (`#FEE2E2`), and **Modifications** (`#FEF3C7`). Clicking any change in the Changes sidebar navigates directly to the corresponding block.
- **Grounded AI & Local Deterministic Mode**:
  - Supports any OpenAI-compatible API (`AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`) with retrieval-augmented chunking and explicit user consent before sending document excerpts externally.
  - **Works without an AI API key**: falls back to a clearly labeled **Local Deterministic Mode** for document comparison summaries, date/duration/financial extraction, and keyword-based passage retrieval.
- **Voice Input**: Real browser speech recognition via the Web Speech API (when supported by the browser).

---

## Technology Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Lucide React
- **Backend**: Python 3.14, FastAPI, Uvicorn, Pydantic v2, SQLite
- **Document Processing**: PyMuPDF (`pymupdf`), `python-docx`, Python `difflib`, optional Tesseract OCR & LibreOffice

---

## Folder Structure

```text
antigravity axis/
├── backend/
│   ├── main.py                  # FastAPI entrypoint & CORS
│   ├── config.py                # Settings & environment configuration
│   ├── database.py              # SQLite schema & connection helper
│   ├── requirements.txt
│   ├── .env.example
│   ├── models/schemas.py        # Pydantic request/response models
│   ├── routes/                  # REST API endpoints
│   ├── services/                # Extraction, comparison, RAG, AI, chat
│   └── tests/test_api.py        # Automated pytest suite
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js           # Proxies /api to http://127.0.0.1:8000
│   └── src/
│       ├── App.jsx
│       ├── services/api.js
│       └── components/          # Sidebar, ChatHistory, Viewers, Chat
├── samples/
│   ├── generate_samples.py      # Generates NDA_v1..v3 (.pdf & .docx)
│   └── NDA_v1..v3.{pdf,docx}
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Python**: 3.11+ (verified on Python 3.14.3)
- **Node.js**: 18+ (verified on Node v22.16.0, npm 10.9.2)
- *(Optional)* **Tesseract OCR** for scanned PDFs without selectable text
- *(Optional)* **LibreOffice** for high-fidelity DOCX page layout conversion

---

## Installation & Startup (Windows PowerShell)

### 1. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item .env.example .env
```

Start the FastAPI backend:

```powershell
cd backend
.\.venv\Scripts\uvicorn.exe main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend Setup

In a new PowerShell terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the application in your browser at:
**http://localhost:5173**

---

## Optional AI API Configuration

Edit `backend/.env` to enable an OpenAI-compatible LLM:

```env
AI_PROVIDER=openai_compatible
AI_API_KEY=your-api-key-here
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

If `AI_API_KEY` is left blank, all document upload, viewing, comparison, highlighting, and deterministic analysis features continue to work locally.

---

## Testing with Sample NDA Documents

Three realistic sample NDAs (`NDA_v1`, `NDA_v2`, `NDA_v3` in both `.pdf` and `.docx`) are provided in `samples/`:

1. Start both the backend and frontend servers.
2. Open `http://localhost:5173`.
3. Upload `samples/NDA_v1.pdf` to **Document A**, `samples/NDA_v2.pdf` to **Document B**, and `samples/NDA_v3.pdf` to **Document C**.
4. Inspect the **Changes** sidebar (`A → B`, `B → C`, `A → C`), click individual changes to jump to highlighted sections, toggle **Sync Scroll**, and ask questions in the chat bar such as:
   - `"Compare all three versions and summarize changes in dates and terms."`
   - `"Extract all dates and financial amounts."`
   - `"What clauses were removed from Version A?"`

### Running Automated Tests

```powershell
.\backend\.venv\Scripts\pytest.exe -v backend\tests\test_api.py
```

### Building Frontend for Production

```powershell
cd frontend
npm run build
```

---

## Known Limitations

- **Visual Formatting & Images**: The comparison engine compares extracted text blocks; fonts, colors, and embedded images are not diffed.
- **DOCX Page Numbers**: Without LibreOffice installed, DOCX files render in a structured HTML flow view rather than fixed pages, so exact page numbers are not fabricated.
- **Scanned PDFs**: PDFs without selectable text require Tesseract OCR to be installed and on `PATH` (or configured via `TESSERACT_CMD`).
- **Voice Input**: Relies on browser support for the Web Speech API (supported in Chrome and Edge; unavailable in browsers without `SpeechRecognition`).
