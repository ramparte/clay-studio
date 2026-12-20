# Clay Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver an independent form-first pottery explorer with transferable textures, material studies, handbuilding and local photo inspiration.

**Architecture:** Pure recipe functions drive both the WebGL view and fabrication. A separate, optional storage service accepts versioned favorites.

**Tech Stack:** ES modules, Three.js, Python 3.11+, SQLite

**Spec:** docs/design.md

## Global Constraints
Mobile and desktop. No changes to the old designer. No private data in the repo.

## Review Focus
Legacy equivalence, silhouette extraction, panel stretch, invalid geometry, library isolation.

- [x] Test and implement geometry(p,n,m) and transfer(p,form) in web/tea/form.mjs. Verify closed oriented indexed meshes, new surfaces, preserved fields and unchanged legacy output.
- [x] Implement photo profile extraction in photo.mjs and panel diagrams and tooling in make.mjs. Test synthetic profile and seam lengths, dimensions, downloadable solids and SVGs.
- [x] Build responsive controls in desk.mjs and studio.mjs including class picker, glaze families, nine variants, ancestry and gallery. Exercise touch and desktop.
- [x] Validate recipes and sync with tools/phone_server.py and tools/favorites.py. Clone a read-only snapshot on first installation only. Verify via node --test and Python tests.
- [x] Deploy separate loopback service through the private network, smoke-test HTTPS, check all saved designs, archive clean source and instructions.
