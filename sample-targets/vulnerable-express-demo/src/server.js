'use strict';

const app = require('./app');

const PORT = process.env.PORT || 4500;

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Vulnerable Express demo listening on http://127.0.0.1:${PORT}`);
});
