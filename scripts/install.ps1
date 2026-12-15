param (
    [string]$tool = "antigravity",
    [string]$repoUrl = "https://github.com/ripienaar/free-for-dev.git"
)

Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host "   SELLERHUB / ANTIGRAVITY FREE-FOR-DEV INTEGRATION INSTALLER     " -ForegroundColor Cyan
Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Configuring Tool: $tool" -ForegroundColor Yellow
Write-Host "Upstream Repo:    $repoUrl" -ForegroundColor Yellow
Write-Host ""

$targetDir = "free-for-dev"
if (Test-Path $targetDir) {
    Write-Host "[OK] Repository directory '$targetDir' found." -ForegroundColor Green
} else {
    Write-Host "Cloning free-for-dev repository..." -ForegroundColor Cyan
    git clone $repoUrl $targetDir
}

Write-Host "Indexing free-tier developer tools into data/free-resources.json..." -ForegroundColor Cyan
node scripts/index-free-resources.js

Write-Host "Registering Antigravity Skill in .agents/skills/free-for-dev..." -ForegroundColor Cyan
if (Test-Path ".agents/skills/free-for-dev/SKILL.md") {
    Write-Host "[OK] Antigravity skill manifest verified (.agents/skills/free-for-dev/SKILL.md)" -ForegroundColor Green
} else {
    Write-Host "[WARN] SKILL.md missing. Check skill directory." -ForegroundColor Yellow
}

Write-Host "Compiling SellerHub backend..." -ForegroundColor Cyan
npm run build

Write-Host ""
Write-Host "==================================================================" -ForegroundColor Green
Write-Host "   INSTALLATION COMPLETE FOR ANTIGRAVITY AND SELLERHUB!           " -ForegroundColor Green
Write-Host "==================================================================" -ForegroundColor Green
Write-Host ""
Write-Host "Available Access Interfaces:"
Write-Host '  1. CLI Search:   node .agents/skills/free-for-dev/scripts/search.js [query]'
Write-Host '  2. REST API:     GET http://localhost:3000/api/free-resources?q=redis'
Write-Host '  3. Stack Guide:  GET http://localhost:3000/api/free-resources/recommendations'
Write-Host '  4. Agent Skill:  .agents/skills/free-for-dev/SKILL.md'
Write-Host ""
