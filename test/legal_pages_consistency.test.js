const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repositoryRoot = path.join(__dirname, '..');

for (const legalPage of ['terms.html', 'privacy.html']) {
  test(`${legalPage} is synchronized between AlfeCode and Aurora`, () => {
    const alfeCodeCopy = fs.readFileSync(
      path.join(repositoryRoot, 'AlfeCode', 'public', legalPage),
      'utf8',
    );
    const auroraCopy = fs.readFileSync(
      path.join(repositoryRoot, 'Aurora', 'public', legalPage),
      'utf8',
    );

    assert.equal(
      auroraCopy,
      alfeCodeCopy,
      `${legalPage} differs; update both public copies together`,
    );
  });
}
