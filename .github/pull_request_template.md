## What & why
<!-- Task ID(s) (T-x.yy), requirement IDs, HCT or P0-deferred -->

## Checklist
- [ ] `pnpm lint && pnpm typecheck && pnpm test` pass; `pnpm test:db` if schema/RLS changed
- [ ] Every new API route: Zod parse → authz helper → service (SEC-01)
- [ ] No secrets, no real personal data; mock/recorded AI output labeled
- [ ] UI strings in `messages/{en,ja}.json`; design tokens only
- [ ] Spec edited in this PR if a contract changed (§1.4); deviations in `docs/DEVIATIONS.md`
