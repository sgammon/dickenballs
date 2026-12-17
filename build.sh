#!/bin/sh
set -eu
out=.dev/sites/main
elide install --ecosystems npm
elide build
elide bundle ui/app.jsx client/analytics.js --platform browser --format esm --minify --define 'process.env.NODE_ENV="production"' --outdir "$out"
node node_modules/@tailwindcss/cli/dist/index.mjs --input ui/styles.css --output "$out/styles.css" --minify
