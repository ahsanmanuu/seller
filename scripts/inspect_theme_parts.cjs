const fs = require('fs');

const theme = fs.readFileSync('stitch-designs/theme_studio.html', 'utf8');

// Find the 3-column workspace start
const workspaceStart = theme.indexOf('<!-- MAIN THREE-COLUMN WORKSPACE -->');
console.log('Workspace start:', workspaceStart);

// Find the script start and end
const scriptStart = theme.indexOf('<script>', workspaceStart);
const scriptEnd = theme.lastIndexOf('</script>');
console.log('Script start:', scriptStart, 'scriptEnd:', scriptEnd);

const workspaceContent = theme.slice(workspaceStart, scriptStart);
console.log('Workspace content length:', workspaceContent.length);

const themeScript = theme.slice(scriptStart, scriptEnd + 9);
console.log('Theme script length:', themeScript.length);

