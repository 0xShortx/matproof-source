# Device Agent Database Migration

## Schema Changes Added

I've created the database schema for the device agent. Here's what was added:

### 1. New Model: DeviceCheckIn
**File:** `packages/db/prisma/schema/device-checkin.prisma`

Tracks device compliance status:
- `deviceId` - Unique device identifier
- `hostname` - Device name
- `osVersion` - Operating system version
- Security compliance: firewall, encryption, updates, screen lock
- `installedApps` - JSON array of installed applications
- Relations to Organization and Member

### 2. Updated Models

**Organization** (`organization.prisma`):
- Added: `deviceCheckIns DeviceCheckIn[]`

**Member** (`auth.prisma`):
- Added: `deviceCheckIns DeviceCheckIn[]`

## How to Apply

### Option 1: Using Prisma Migrate (Recommended)

```bash
cd ~/Development/matproof/packages/db

# Generate migration
bunx prisma migrate dev --name add_device_agent

# Or apply directly (if you trust the schema)
bunx prisma migrate deploy

# Generate client
bunx prisma generate
```

### Option 2: Manual SQL (If migrate doesn't work)

```bash
# Connect to your database
psql $DATABASE_URL

# Run the migration SQL
\i apps/agent-macos/prisma/migrations/20250202_add_device_agent/migration.sql
```

### Option 3: Using Neon Console

1. Go to https://console.neon.tech
2. Connect to your project
3. Open SQL Editor
4. Run the SQL from: `apps/agent-macos/prisma/migrations/20250202_add_device_agent/migration.sql`

## Verification

After applying, verify with:

```sql
-- Check if table exists
SELECT * FROM "DeviceCheckIn" LIMIT 1;

-- Check indexes
SELECT indexname FROM pg_indexes WHERE tablename = 'DeviceCheckIn';
```

## Troubleshooting

**If migration fails:**
1. Check that no conflicting table exists
2. Ensure you have proper database permissions
3. Try `bunx prisma db pull` first to sync schema

**If you get permission errors:**
- Make sure your database user has CREATE TABLE privileges
- Run: `GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_user;`

## Next Steps

After applying the migration:
1. Build the Swift agent: `cd apps/agent-macos && swiftc MatproofAgent.swift`
2. Test the agent locally
3. Code sign and create DMG
4. Upload to S3
5. Update portal download links

## Need Help?

If the migration fails, send me:
1. The error message
2. Your current Prisma schema version
3. Whether you can run SQL directly in Neon console

I can create alternative migration scripts.
