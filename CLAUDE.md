# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development - starts both main and renderer processes with hot reload
npm run dev

# Alternative: Run electron directly (useful for debugging main process console output)
npx electron .

# Build for production
npm run build

# Package Windows exe installer (output: release/)
npm run package

# Package without creating installer (output: dist/)
npm run package:dir
```

## Architecture

This is an Electron desktop application for clinical trial eligibility checking using AI. The architecture follows a strict separation between main process (Node.js) and renderer process (React).

### Process Boundaries

```
┌─────────────────────────────────────────────────────┐
│                   Renderer Process                  │
│  (React UI, hooks/useIPC.ts, components/)          │
│  State: Zustand store (useStore.ts)                │
└──────────────────────┬──────────────────────────────┘
                       │ IPC (invoke/handle)
┌──────────────────────┴──────────────────────────────┐
│                    Main Process                     │
│  ┌──────────────────────────────────────────────┐  │
│  │ IPCManager (src/main/ipc/index.ts)           │  │
│  │  - FileHandler: file operations              │  │
│  │  - AIHandler: GLM-4 AI operations            │  │
│  │  - ExcelHandler: Excel export                │  │
│  │  - OcrHandler: Tesseract OCR                 │  │
│  └──────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────┐  │
│  │ Services (src/main/services/)                │  │
│  │  - GLMService.ts: Zhipu AI integration       │  │
│  │  - FileService.ts: File validation/storage   │  │
│  │  - PdfService.ts: PDF text extraction        │  │
│  │  - OcrService.ts: Image OCR                  │  │
│  │  - ExcelService.ts: ExcelJS report generation│  │
│  │  - ArchiveService.ts: ZIP extraction         │  │
│  └──────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

### Key Integration Points

**IPC Communication**: All renderer-to-main communication goes through `window.electronAPI` (defined in `src/main/preload.ts`). The IPC channels are defined in `IPCTChannel` enum (`src/shared/types/index.ts`).

**Shared Types**: `src/shared/types/index.ts` contains ALL TypeScript types shared between main and renderer processes. This is the single source of truth for data structures.

**Cross-Handler Service Sharing**: Some handlers need to access services owned by other handlers. The IPCManager uses getter functions to enable this - e.g., `AIHandler.setFileGetter()` allows it to access file data from `FileHandler`. When adding new cross-handler dependencies, add the getter in `IPCManager` constructor.

**State Management**: Renderer process uses Zustand for global state (`src/renderer/hooks/useStore.ts`). State includes protocol files, subject files, eligibility criteria, check reports, chat messages, and API key configuration.

## Application Flow

1. **User uploads protocol files** → StorageZone.PROTOCOL → file text extraction (PDF/OCR)
2. **Extract eligibility criteria** → GLMService extracts inclusion/exclusion criteria → EligibilityCriteriaSet
3. **User uploads subject files** → StorageZone.SUBJECT → file text extraction
4. **Check eligibility** → GLMService compares subject data against criteria → SubjectCheckReport
5. **Export results** → ExcelService generates .xlsx files

## Zone System

The app uses two storage zones:
- `StorageZone.PROTOCOL` ("存储区A") - Clinical trial protocol documents
- `StorageZone.SUBJECT` ("存储区B") - Subject/patient documents

Each zone has different file type restrictions (see `STORAGE_ZONE_CONFIG` in `src/shared/constants/index.ts`).

## Webpack Configuration

- **Main process** (`webpack.main.config.js`): Multi-compiler setup with TWO entries - `index.ts` (main process) and `preload.ts` (preload script). Both output to `dist/main/`.
- **Renderer process** (`webpack.renderer.config.js`): Compiles React app with Tailwind CSS via postcss-loader, uses `webpack-dev-server` for HMR.

The `tsconfig.json` path aliases (`@main/*`, `@renderer/*`, `@shared/*`) are mirrored in both webpack configs. When adding new imports, use these aliases consistently.

## File Processing Pipeline

Files go through states: `PENDING` → `PROCESSING` → `COMPLETED` or `FAILED`. The `FileService` maintains file metadata in memory during the session.

For images: `OcrService` → Tesseract.js with `chi_sim+eng` language
For PDFs: `PdfService` → pdf-parse
For archives: `ArchiveService` → adm-zip → recursive processing

### OCR Language Pack Setup

Tesseract.js requires language packs (`chi_sim.traineddata` for Chinese, `eng.traineddata` for English) to be stored locally. The app expects these files in:

```
~/.tesseractjs-cache/
├── chi_sim.traineddata
├── chi_sim_vert.traineddata
└── eng.traineddata
```

**Key OCR Configuration** (see `src/main/services/OcrService.ts`):
- `workerPath`: Must be explicitly set to `process.cwd()/node_modules/tesseract.js/src/worker-script/node/index.js` due to webpack bundling altering `__dirname`
- `langPath`: Points to local language pack directory (`~/.tesseractjs-cache`)
- `cachePath`: Same as `langPath` for local file access
- `gzip`: Set to `false` to use uncompressed `.traineddata` files

Language packs can be downloaded from:
- https://github.com/tesseract-ocr/tessdata/tree/main
- Or Chinese mirrors if GitHub is inaccessible

## AI Integration

The app uses Zhipu GLM-4 API. Key implementation details:

**API Key Storage**: The API key is stored in localStorage in the renderer process (set via UI settings). It's passed to the main process through IPC on each AI operation. Do NOT hardcode API keys.

**Mock Mode**: `GLMService.ts` has a `MOCK_MODE` constant (line 14). Set to `true` for testing without real API calls. This returns predefined mock data for criteria extraction.

**Error Handling**: `GLMService` has comprehensive error code mapping for both HTTP status codes (401, 429, etc.) and Zhipu business error codes (1000-1309). When adding AI-related features, ensure errors are caught and presented with user-friendly messages.

**JWT Token Generation**: The service generates JWT tokens from API keys using the `jsonwebtoken` library. The API key format is `id.secret`.

## Development Notes

- **Adding new IPC channels**: Update `IPCTChannel` enum in `src/shared/types/index.ts`, add handler in appropriate handler class, and expose in `preload.ts`
- **Type safety**: All data crossing process boundaries must be typed in `src/shared/types/index.ts`
- **Path aliases**: Use `@main/*` for main process imports, `@renderer/*` for renderer, `@shared/*` for shared code
- **OCR Progress**: The OcrHandler sends progress events via `ocr:progress` IPC channel. Listen via `window.electronAPI.onOCRProgress()` in renderer
- **Webpack `__dirname` Issue**: The webpack config has `__dirname: false`, which means bundled code's `__dirname` differs from source. When constructing paths to node_modules (e.g., for Tesseract worker), use `process.cwd()` instead of `__dirname` to get the correct project root directory
