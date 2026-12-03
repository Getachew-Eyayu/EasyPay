const fs = require('fs');
const code = fs.readFileSync('scratch/cbe-app.js', 'utf8');

// Look for legacy, token, v2, encrypt, decrypt, decode in the code
const keywords = ['legacy', 'v2', 'token', 'tamper', 'hash', 'encrypt', 'decode'];
keywords.forEach(kw => {
  let idx = 0;
  let count = 0;
  while ((idx = code.toLowerCase().indexOf(kw, idx)) !== -1 && count < 5) {
    console.log(`[KW: ${kw}]`, code.substring(Math.max(0, idx - 50), Math.min(code.length, idx + 100)));
    idx += kw.length + 100;
    count++;
  }
});
