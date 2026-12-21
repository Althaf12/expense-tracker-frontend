# Pocket diary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Give Expense Tracker the pocket-diary look. **Spec:** `docs/superpowers/specs/2026-12-22-pocket-diary-design.md`

## Global Constraints
- Series colours `--series-1..8` keep their order; a category's colour follows its name, never its rank. More than eight categories: the rest are grey.
- SummaryGrid and SpendByCategory keep their props.

## Review Focus
- Ribbon with no spending: no ribbon, existing empty text.
- Filtering the category table must not repaint categories.
- Count-up with reduced motion shows the final figure at once.
- Paid stamp animates only for an expense ticked now, not on page load.
- Phone (390 px): money card and ribbon fit without sideways scroll.

### Task 1: Tokens, Sora, MUI theme, light default — `src/styles.css`, `src/theme.ts`, `src/main.tsx`, `src/context/ThemeContext.tsx`
### Task 2: Category colours — create `src/pages/dashboard/categoryColors.ts`: `categoryColors(names: string[]): Map<string, string>` (alphabetical order → `var(--series-n)`, ninth onwards `var(--text-3)`)
### Task 3: Money card — `SummaryGrid.tsx`/`.module.css`, `useCountUp(value: number, ms?: number): number` in `src/pages/dashboard/useCountUp.ts`
### Task 4: Ribbon and dots — `SpendByCategory.tsx`/`.module.css`
### Task 5: Paid stamp — `PlannedExpenses.tsx`/`.module.css`
### Task 6: Shell polish (pill buttons), run locally for the owner
