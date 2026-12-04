#!/bin/bash
set -e

echo "🚀 Building Matproof Portal..."

# Install bun if not present
if ! command -v bun &> /dev/null; then
    echo "📦 Installing bun..."
    npm install -g bun
fi

# Go to repo root
cd "$(dirname "$0")/.."

# Set memory limit
export NODE_OPTIONS="--max-old-space-size=4096"

# Install all dependencies
echo "📦 Installing dependencies..."
bun install

# Build workspace packages
echo "🔨 Building @matproof/ui..."
bun run --filter @matproof/ui build

echo "🔨 Building @matproof/db..."
bun run --filter @matproof/db build

# Build Portal
echo "🔨 Building Portal..."
cd apps/portal
TURBOPACK=0 bun run build

echo "✅ Portal build complete!"
