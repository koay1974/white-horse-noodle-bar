/* Compare actual legacy checkout quotes with the replacement rules.
 * Run locally: node tests/foodbooking-parity.cjs
 * Exit 1 means do not deploy tariffs yet. Public locations only; no account data.
 */
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const w = {}; w.window = w; vm.createContext(w);
for (const f of ['menu-data','postcode-data','delivery-data','delivery-map'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),w);
const cases = [
  {postcode:'LE11 5RA',town:'Loughborough',fee:3.80,min:20,method:'previous verified legacy quote; compare postcode centroid'},
  {postcode:'LE12 7DB',town:'Mountsorrel',point:{lat:52.727579,lng:-1.136403},fee:6.85,min:35,method:'public Memorial Centre; pin moved slightly then confirmed'},
  {postcode:'LE12 9AN',town:'Shepshed',point:{lat:52.772501,lng:-1.291042},fee:5.50,min:35,method:'public library; legacy address-only quote'},
  {postcode:'LE12 8PZ',town:'Barrow upon Soar',point:{lat:52.753629,lng:-1.147650},fee:5.85,min:30,method:'public library; legacy address-only quote'},
  {postcode:'LE12 7RS',town:'Sileby',point:{lat:52.729002,lng:-1.110306},fee:6.85,min:35,method:'public library; legacy address-only quote'}
];
let failures=0;
for(const c of cases){
  const centroid=w.Delivery.postcodeLoc(c.postcode);
  const q=w.Delivery.evaluateAddress({postcode:c.postcode,town:c.town,centroid},c.point||centroid);
  const match=q.deliverable&&q.zone&&q.zone.fee===c.fee&&q.zone.min===c.min;
  if(!match)failures++;
  const actual=q.deliverable ? '£'+q.zone.fee.toFixed(2)+' / min £'+q.zone.min.toFixed(2) : 'NOT DELIVERABLE ('+q.reason+')';
  console.log((match?'PASS':'FAIL')+' '+c.town+' '+c.postcode+' | old £'+c.fee.toFixed(2)+' / min £'+c.min.toFixed(2)+' | candidate '+actual);
}
console.log((cases.length-failures)+'/'+cases.length+' legacy quotes match. Exact circle radii and custom polygon coordinates still require owner verification.');
if(failures){console.log('RELEASE BLOCKED: mismatched delivery tariff / coverage.');process.exitCode=1;}
