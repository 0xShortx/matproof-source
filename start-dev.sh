#!/bin/bash

# Matproof Dev Server Launcher
# Starts all 3 services: API (3333), Main App (3000), Portal (3002)

echo "🚀 Starting Matproof Development Servers..."
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to check if port is in use
check_port() {
    lsof -Pi :$1 -sTCP:LISTEN -t >/dev/null 2>&1
}

# Kill existing processes on required ports
echo "🧹 Cleaning up existing processes..."
for port in 3000 3002 3333; do
    if check_port $port; then
        echo "  Stopping process on port $port"
        lsof -ti :$port | xargs kill -9 2>/dev/null
    fi
done
sleep 2

echo ""
echo "📦 Starting services..."
echo ""

# Start API Server (Port 3333)
echo "${YELLOW}▶ Starting API Server on port 3333...${NC}"
cd ~/Development/matproof/apps/api
if [ ! -d "dist" ]; then
    echo "  Building API for first time..."
    bun run build
fi
node dist/apps/api/src/main.js > /tmp/api-server.log 2>&1 &
API_PID=$!
echo "  PID: $API_PID"

# Wait for API to start
sleep 5

# Start Main App (Port 3000)
echo "${YELLOW}▶ Starting Main App on port 3000...${NC}"
cd ~/Development/matproof/apps/app
bun run dev > /tmp/app-server.log 2>&1 &
APP_PID=$!
echo "  PID: $APP_PID"

# Wait for Main App
sleep 10

# Start Portal (Port 3002)
echo "${YELLOW}▶ Starting Portal on port 3002...${NC}"
cd ~/Development/matproof/apps/portal
bun run dev > /tmp/portal-server.log 2>&1 &
PORTAL_PID=$!
echo "  PID: $PORTAL_PID"

echo ""
echo "⏳ Waiting for services to initialize..."
sleep 15

echo ""
echo "✅ Services started!"
echo ""
echo "${GREEN}📍 Access your apps:${NC}"
echo "  Main App:  http://localhost:3000"
echo "  Portal:    http://localhost:3002"
echo "  API:       http://localhost:3333"
echo ""
echo "📋 To check logs:"
echo "  API:    tail -f /tmp/api-server.log"
echo "  App:    tail -f /tmp/app-server.log"
echo "  Portal: tail -f /tmp/portal-server.log"
echo ""
echo "🛑 To stop all servers:"
echo "  kill $API_PID $APP_PID $PORTAL_PID"
echo "  or run: lsof -ti:3000,3002,3333 | xargs kill -9"
echo ""

# Save PIDs to file for easy stopping
echo "$API_PID $APP_PID $PORTAL_PID" > /tmp/matproof-pids.txt

# Keep script running and show status
while true; do
    echo "${GREEN}✓ All servers running (Press Ctrl+C to stop)${NC}"
    sleep 30
done
