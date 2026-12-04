# ⚠ NOT THE LIVE DOCS SOURCE

**The live Matproof public documentation at https://docs.matproof.com is published from a separate repo:**

- Repo: https://github.com/0xShortx/matproof-docs
- Local clone: `~/Development/matproof-docs`
- Hosted by: Mintlify (rebuilds on push to that repo's `main`)

Do **not** edit MDX files here expecting them to appear on docs.matproof.com — Mintlify is not configured against this directory. This trap has cost real time before.

## When you want to update public docs

```bash
cd ~/Development/matproof-docs
# edit MDX, update mint.json nav as needed
git add -A && git commit -m "docs: ..."
git push origin main
# Mintlify rebuilds within ~1 min
```

## Why this directory still exists

Historical: a Comp AI / Mintlify starter scaffold that was never fully migrated and never wired to a live deploy. Contains stale, sometimes inaccurate MDX. Treat as archive, not source.

If you want to clean it up, move any still-useful content to `~/Development/matproof-docs` first, verify on docs.matproof.com, then `git rm -r packages/docs/`.
