# @matproof/db

Database package for Matproof.

## What’s included

- Prisma schema: `dist/schema.prisma`
- Built output: `dist/`
- Postinstall helper binary: `comp-prisma-postinstall`

## Install

```bash
bun add @matproof/db
```

## Usage

```ts
import { db } from '@matproof/db';
```

## Notes

- Publishing runs a build automatically via `prepublishOnly`.
- See `INTEGRATION_GUIDE.md` for integration details.


