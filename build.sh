#!/bin/sh
set -eu
elide install --ecosystems npm
elide build
bun build src/app.jsx --target=browser --minify --define 'process.env.NODE_ENV="production"' --outfile=.dev/sites/main/app.js
bun build client/analytics.js --target=browser --format=esm --minify --outfile=.dev/sites/main/analytics.js
