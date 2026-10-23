# Agent notes

Conventions for anyone (human or AI agent) changing this codebase.

## Loading states: skeletons, not spinners

- When a screen or section is **loading content**, show a **skeleton loader shaped like the real layout** (same rows, cards and field sizes), so the page doesn't jump when data arrives.
- Do **not** use a centred spinner / `ActivityIndicator` / "Loading…" text for content loading.
- Spinners are fine only for **in-flight actions** (a button that is saving or paying, pull-to-refresh, "load more" at the end of a list).
- Reuse the existing skeleton building blocks: `SkeletonBlock` in `components/shared/Skeleton.tsx`.
- When you add a new screen, add a matching skeleton next to the existing ones instead of a spinner.
