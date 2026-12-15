#!/usr/bin/env bash

# ==============================================================================
# SellerHub / Antigravity Free-for-Dev Installer
# Usage:
#   ./scripts/install.sh --tool antigravity
#   ./scripts/install.sh https://github.com/ripienaar/free-for-dev.git
# ==============================================================================

set -e

GREEN='\033[0;32m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
BOLD='\033[1m'
NC='\033[0m' # No Color

echo -e "${CYAN}${BOLD}"
echo "=================================================================="
echo "   ⚡ SELLERHUB / ANTIGRAVITY FREE-FOR-DEV INTEGRATION INSTALLER  "
echo "=================================================================="
echo -e "${NC}"

TOOL="antigravity"
REPO_URL="https://github.com/ripienaar/free-for-dev.git"
TARGET_DIR="free-for-dev"

# Parse arguments
while [[ "$#" -gt 0 ]]; do
    case $1 in
        --tool)
            TOOL="$2"
            shift 2
            ;;
        http*)
            REPO_URL="$1"
            shift
            ;;
        *)
            shift
            ;;
    esac
done

echo -e "${YELLOW}⚙️  Configuring Tool:${NC} ${BOLD}${TOOL}${NC}"
echo -e "${YELLOW}📦 Upstream Repo:${NC}    ${BOLD}${REPO_URL}${NC}"
echo ""

# 1. Check / Clone free-for-dev
if [ -d "$TARGET_DIR" ]; then
    echo -e "${GREEN}✓${NC} Repository directory '${TARGET_DIR}' found."
else
    echo -e "${CYAN}Cloning free-for-dev repository...${NC}"
    git clone "$REPO_URL" "$TARGET_DIR"
fi

# 2. Build JSON Catalog Index
echo -e "${CYAN}Indexing 1,300+ free-tier developer tools into data/free-resources.json...${NC}"
node scripts/index-free-resources.js

# 3. Verify Antigravity Skill Registration
echo -e "${CYAN}Registering Antigravity Skill in .agents/skills/free-for-dev...${NC}"
if [ -f ".agents/skills/free-for-dev/SKILL.md" ]; then
    echo -e "${GREEN}✓${NC} Antigravity skill manifest verified (.agents/skills/free-for-dev/SKILL.md)"
else
    echo -e "${YELLOW}Warning: SKILL.md missing. Check skill directory.${NC}"
fi

# 4. Build TypeScript backend
echo -e "${CYAN}Compiling SellerHub backend...${NC}"
npm run build

echo ""
echo -e "${GREEN}${BOLD}==================================================================${NC}"
echo -e "${GREEN}${BOLD}   🎉 INSTALLATION COMPLETE FOR ANTIGRAVITY & SELLERHUB!          ${NC}"
echo -e "${GREEN}${BOLD}==================================================================${NC}"
echo ""
echo -e "Available Access Interfaces:"
echo -e "  1. CLI Search:   ${BOLD}node .agents/skills/free-for-dev/scripts/search.js <query>${NC}"
echo -e "  2. REST API:     ${BOLD}GET http://localhost:3000/api/free-resources?q=redis${NC}"
echo -e "  3. Stack Guide:  ${BOLD}GET http://localhost:3000/api/free-resources/recommendations${NC}"
echo -e "  4. Agent Skill:  ${BOLD}.agents/skills/free-for-dev/SKILL.md${NC}"
echo ""
