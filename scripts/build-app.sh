#!/bin/bash
set -e

echo "🚀 Building Matproof App..."

# Install bun if not present
if ! command -v bun &> /dev/null; then
    echo "📦 Installing bun..."
    npm install -g bun
fi

# Go to repo root
cd "$(dirname "$0")/.."

# Set memory limit - server has 7.6GB, leave room for other containers (~3GB)
export NODE_OPTIONS="--max-old-space-size=4096"

# Install all dependencies
echo "📦 Installing dependencies..."
bun install

# Build workspace packages
echo "🔨 Building @matproof/ui..."
bun run --filter @matproof/ui build

echo "🔨 Building @matproof/db..."
bun run --filter @matproof/db build

# Build App
echo "🔨 Building App..."
cd apps/app
TURBOPACK=0 bun run build

echo "✅ App build complete!"
