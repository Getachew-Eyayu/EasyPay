const https = require('https');

const candidates = [
  'https://Mb.cbe.com.et/api/v1/transactions/public/transaction-detail?reference=FT263344JKQC',
  'https://Mb.cbe.com.et/api/v1/transactions/public/transaction-detail?id=FT263344JKQC',
  'https://Mb.cbe.com.et/api/v1/transactions/public/reference/FT263344JKQC',
  'https://Mb.cbe.com.et/api/v1/transactions/public/by-reference/FT263344JKQC',
  'https://Mb.cbe.com.et/api/v1/transactions/public/receipt/FT263344JKQC',
  'https://mbreciept.cbe.com.et/api/receipt/FT263344JKQC',
  'https://mbreciept.cbe.com.et/api/transaction/FT263344JKQC',
];

async function check() {
  for (const url of candidates) {
    await new Promise((resolve) => {
      https.get(url, {
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          'Origin': 'https://mbreciept.cbe.com.et',
          'X-App-ID': 'd1292e42-7400-49de-a2d3-9731caa4c819',
          'X-App-Version': '0a01980b-9859-1369-8198-59f403820000'
        }
      }, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          console.log(`URL: ${url}`);
          console.log(`STATUS: ${res.statusCode} -> ${body.substring(0, 100)}\n`);
          resolve();
        });
      }).on('error', err => {
        console.log(`ERR: ${url} -> ${err.message}\n`);
        resolve();
      });
    });
  }
}

check();
