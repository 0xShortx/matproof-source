#!/bin/bash
set -e

echo "🚀 Building Matproof API..."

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
echo "🔨 Building @matproof/db..."
bun run --filter @matproof/db build

echo "🔨 Building @matproof/integration-platform..."
bun run --filter @matproof/integration-platform build

echo "🔨 Building @matproof/email..."
bun run --filter @matproof/email build || echo "⚠️ Email build failed, continuing..."

# Build API
echo "🔨 Building API..."
cd apps/api
bun run build

echo "✅ API build complete!"
