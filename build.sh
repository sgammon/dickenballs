#!/bin/sh
set -eu
out=.dev/sites/main
elide install --ecosystems npm
elide build
bun build ui/app.jsx --target=browser --minify --define 'process.env.NODE_ENV="production"' --outfile=$out/app.js
bun node_modules/@tailwindcss/cli/dist/index.mjs --input ui/styles.css --output $out/styles.css --minify
bun build client/analytics.js --target=browser --format=esm --minify --outfile=$out/analytics.js
