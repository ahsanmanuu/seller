const fs = require('fs');
const path = require('path');

const targetFile = path.join(__dirname, 'build_seller_orders_refined.cjs');
let code = fs.readFileSync(targetFile, 'utf8');

const startIdx = code.indexOf('// UNIVERSAL PRINT & PREVIEW CONTROLLER');
const endIdx = code.indexOf('window.printOrdersRegister = function() {');

if (startIdx !== -1 && endIdx !== -1) {
  let sub = code.substring(startIdx, endIdx);
  // Replace unescaped backticks
  sub = sub.replace(/(?<!\\)`/g, '\\`');
  // Replace unescaped ${ with \${
  sub = sub.replace(/(?<!\\)\$\{/g, '\\${');
  code = code.substring(0, startIdx) + sub + code.substring(endIdx);
  fs.writeFileSync(targetFile, code, 'utf8');
  console.log('Fixed backticks in build_seller_orders_refined.cjs');
} else {
  console.log('Could not find markers', startIdx, endIdx);
}

