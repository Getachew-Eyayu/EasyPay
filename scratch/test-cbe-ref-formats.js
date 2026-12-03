const https = require('https');

const tests = [
  'FT263344JKQC',
  'FT263344JKQC-74062647',
  'FT263344JKQC:74062647',
  'FT263344JKQC74062647',
  'FT263344JKQC-1000374062647',
  'FT263344JKQC:1000374062647',
  'FT263344JKQC_74062647',
];

async function run() {
  for (const candidate of tests) {
    await new Promise((resolve) => {
      const url = `https://Mb.cbe.com.et/api/v1/transactions/public/transaction-detail/${encodeURIComponent(candidate)}`;
      const options = {
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Origin': 'https://mbreciept.cbe.com.et',
          'X-App-ID': 'd1292e42-7400-49de-a2d3-9731caa4c819',
          'X-App-Version': '0a01980b-9859-1369-8198-59f403820000'
        }
      };

      https.get(url, options, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          console.log(`[${candidate}] STATUS: ${res.statusCode} -> ${body.substring(0, 120)}`);
          resolve();
        });
      }).on('error', (err) => {
        console.log(`[${candidate}] ERROR: ${err.message}`);
        resolve();
      });
    });
  }
}

run();
