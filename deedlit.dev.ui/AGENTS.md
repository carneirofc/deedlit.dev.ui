# @carneirofc/ui

- Presentation only: no domain state, API calls or routing.
- The export surface (`src/index.ts` and `./styles.css`) is a public contract: `deedlit.dev.portal` consumes releases of it. Keep changes backwards-compatible, and export new public components and their types from `src/index.ts`.
- Components take `className` overrides, forward `testId` to `data-testid`, use `forwardRef` when they wrap a focusable element, and ship a `*.stories.tsx`.
- Colours and theme values live only in `styles/styles.css` as tokens.
- Hover, press, cursor and glow come from the `ui-*` classes and `fx-hover` in `styles/styles.css`. Do not add `cursor-pointer` or hover transforms in a component.
- The `data-ui-*` attribute names and the `carneirofc-ui:effects:v1` storage key are public contract. Bump the key's `:vN` for an incompatible shape.
- Checks: `pnpm --filter @carneirofc/ui build`, `test` and `build-storybook`.
