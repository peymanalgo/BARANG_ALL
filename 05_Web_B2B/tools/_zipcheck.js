// Validate a deployment zip listing (one entry per line) produced by: tar -tf b2b-site.zip
// usage: node tools/_zipcheck.js <listing.txt>
const fs = require('fs');
const z = fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/).filter(Boolean);
const unwanted = /^\.\/(UI|tools|docker|\.git|storage\/export|storage\/secret\.key|storage\/cache\/|storage\/logs\/|\.env|public\/media\/film)(\/|$)/;
const wanted = /RedirectsController|VisitsController|SystemController|PasswordReset|Core\/Backup\.php|Core\/Visits\.php|Core\/Mail\.php|views\/(system|visits|redirects)\/|views\/(forgot|reset)\.php|site-form\.php|maintenance\.php/;
const out = {
  entries: z.length,
  backslash: z.filter((l) => l.includes('\\')).length,
  schemaMarker: z.filter((l) => l.includes('schema.v')).length,
  unwanted: z.filter((l) => unwanted.test(l)),
  newFiles: z.filter((l) => wanted.test(l)).length,
  docs: z.filter((l) => /DEPLOY-DirectAdmin\.md|README\.md|\.env\.example/.test(l)),
};
console.log(JSON.stringify(out, null, 1));
