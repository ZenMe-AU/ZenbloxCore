# ProtoRibbon Card Setup

**Date:** 2026-12-12  
**Status:** ✅ Complete  
**Build Status:** ✅ Passing  

## Overview

Created a new **ProtoRibbon** card as a parallel implementation of ProtoCard that uses a **local copy of BaseCard**. This allows safe experimentation with ribbon header modifications without affecting the original BaseCard used by 20+ other cards.

## Folder Structure

```
cards/
├── ProtoCard/              (original, unchanged)
│   ├── ProtoCard.tsx
│   ├── stateMachine.ts
│   ├── useProtoCard.ts
│   └── ...
│
└── ProtoRibbon/            (new: parallel card for testing ribbon)
    ├── ProtoRibbonCard.tsx (renamed from ProtoCard.tsx)
    ├── stateMachine.ts     (copied)
    ├── useProtoCard.ts     (copied)
    ├── config.ts           (copied)
    ├── vitest.config.ts    (copied)
    ├── index.ts            (new entry point)
    │
    └── baseCard/           (local copy of BaseCard with ribbon modifications)
        ├── BaseCard.tsx    (modified imports for relative paths)
        └── CardInfo.tsx    (modified imports for relative paths)
```

## Key Files

### Entry Point
- **[index.ts](D:/D/ZBCoreJake2/zeninstallerPvt/ui/corp-src/cards/ProtoRibbon/index.ts)** — Exports ProtoRibbonCard as default

### Card Implementation
- **[ProtoRibbonCard.tsx](D:/D/ZBCoreJake2/zeninstallerPvt/ui/corp-src/cards/ProtoRibbon/ProtoRibbonCard.tsx)**
  - Same structure as original ProtoCard
  - Imports BaseCard from local `./baseCard/BaseCard.tsx`
  - Ready for modifications

### Local BaseCard Copy
- **[baseCard/BaseCard.tsx](D:/D/ZBCoreJake2/zeninstallerPvt/ui/corp-src/cards/ProtoRibbon/baseCard/BaseCard.tsx)**
  - Local copy of original BaseCard
  - Imports updated for relative paths (`.../../../appContext` instead of `../../appContext`)
  - Ready for ribbon header modifications

- **[baseCard/CardInfo.tsx](D:/D/ZBCoreJake2/zeninstallerPvt/ui/corp-src/cards/ProtoRibbon/baseCard/CardInfo.tsx)**
  - Local copy supporting BaseCard
  - Imports updated for relative paths

## URL Activation

Add `?protoribbon=true` to the URL to activate ProtoRibbon card:

```
http://localhost:5173/?protoribbon=true
```

**Note:** ProtoRibbon will be hidden by default (like ProtoCard). It only appears when explicitly enabled via URL parameter.

### App.tsx Changes
- Added import: `import ProtoRibbon from "./cards/ProtoRibbon";`
- Added conditional render: `{INITIAL_URL_PARAMS.get("protoribbon") === "true" && <ProtoRibbon appCtx={appCtxStore} />}`

## Why This Approach?

✅ **ProtoCard remains unchanged** — Original card unaffected  
✅ **BaseCard (component) remains unchanged** — All 20+ other cards unaffected  
✅ **Local BaseCard copy** — Modifications can be tested safely  
✅ **File compare** — Keep file names same so you can compare ProtoRibbon/baseCard/ with components/baseCard/  
✅ **Proof of concept** — Test ribbon before scaling to other cards  

## Next Steps

1. Modify `ProtoRibbon/baseCard/BaseCard.tsx` to add ribbon header functionality
2. Test in browser with `?protoribbon=true`
3. Verify card functionality remains intact (expand/collapse, lifecycle, prerequisites, results)
4. Once approved, copy modifications back to `components/baseCard/BaseCard.tsx`
5. Scale ribbon to other cards gradually

## TypeScript Compilation

✅ All imports resolve correctly  
✅ Relative paths from `baseCard/` subdirectory adjusted to `../../../`  
✅ Build completes without errors  

---

**Key Design Decision:** File names stay the same as originals so file diff tools can clearly show what changed between:
- `zeninstallerPvt/ui/corp-src/cards/ProtoRibbon/baseCard/BaseCard.tsx` (local copy with ribbon)
- `zeninstallerPvt/ui/corp-src/components/baseCard/BaseCard.tsx` (original)
