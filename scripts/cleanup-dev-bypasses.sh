#!/bin/bash
#
# Production Cleanup Script
# Removes all dev mode bypasses (|| true) from the codebase before deployment
#

set -e

PROJECT_DIR="/Users/malte/Development/matproof"
PORTAL_DIR="$PROJECT_DIR/apps/portal/src"

echo "🔍 Finding dev mode bypasses..."

# Find all files with dev mode bypass patterns
echo ""
echo "Files containing '|| true' bypasses:"
grep -r "|| true" $PORTAL_DIR --include="*.tsx" --include="*.ts" -l || echo "  None found"

echo ""
echo "🧹 Cleaning up dev mode bypasses..."

# Remove the || true from all auth bypass conditions
# This keeps the env var check but removes the forced true
find $PORTAL_DIR -type f \( -name "*.tsx" -o -name "*.ts" \) -exec sed -i '' 's/process\.env\.NEXT_PUBLIC_SKIP_AUTH === '\''true'\'' || true/process.env.NEXT_PUBLIC_SKIP_AUTH === '\''true'\''/g' {} \;

echo ""
echo "✅ Cleanup complete!"
echo ""
echo "📋 Summary of changes:"
echo "  - Removed '|| true' from all auth bypass conditions"
echo "  - Auth bypasses now require NEXT_PUBLIC_SKIP_AUTH=true env var"
echo ""
echo "🚀 Ready for production deployment!"
