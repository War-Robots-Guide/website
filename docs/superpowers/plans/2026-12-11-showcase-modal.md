# Split Showcase Modal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `.modal-faded-bg` in `DetailModal` and `BuildDetailModal`, and unify `WeaponModal`, behind one shared split-panel `ShowcaseModal` shell with a clean darker-blue artwork frame on the left and mockup-style refreshed detail cards on the right.

**Architecture:** Introduce a reusable `ShowcaseModal` component (`src/components/common/ShowcaseModal.jsx`) wrapping `ModalOverlay` with a flat 3-child CSS Grid (`showcase-media`, `showcase-header`, `showcase-body`) that pins the darker-blue artwork pane full-height on desktop (`>= 768px`) while scrolling `.showcase-body` independently, collapses cleanly to single-column when no artwork exists or fails to load, and reorders to Header → Artwork Banner → Body on mobile (`< 768px`). Migrate `DetailModal`, `BuildDetailModal`, and `WeaponModal` one by one to compose `ShowcaseModal` and shared detail CSS primitives, delete legacy `.modal-faded-bg` styles, and update Playwright browser tests.

**Tech Stack:** React 19, Vite 8, plain CSS (`src/App.css`, `src/shared.css`, `src/index.css` CSS tokens), Lucide icons, Vitest + React Testing Library, Playwright.

**Spec:** [2026-12-11-showcase-modal-design.md](../specs/2026-12-11-showcase-modal-design.md)
