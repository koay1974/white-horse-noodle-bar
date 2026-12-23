const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
function engine(custom){
 const w={};w.window=w;vm.createContext(w);
 for(const f of ['menu-data','postcode-data','delivery-data','delivery-map']){
  if(f==='delivery-map' && custom)custom(w.RESTAURANT_DATA);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),w);
 }
 return w.Delivery;
}
const d=engine(); const center=d.postcodeLoc('LE11 5RA');assert(center&&center.live);
const a={postcode:'LE11 5RA',town:'Loughborough',centroid:center};
let q=d.evaluateAddress(a,center);assert.equal(q.deliverable,true);assert.equal(q.zone.fee,3.50);assert.equal(q.zone.min,10);
assert.equal(d.evaluateAddress(a,{lat:52.783562,lng:-1.228534}).zone.fee,3.50);
assert.equal(d.evaluateAddress(a,{lat:center.lat+0.05,lng:center.lng}).reason,'pin-mismatch');
assert.equal(d.evaluateAddress({...a,postcode:'SW1A 1AA'},center).deliverable,false);
assert.equal(d.evaluateAddress(a,{lat:NaN,lng:0}).deliverable,false);
assert.equal(d.evaluateAddress(a,{lat:null,lng:null}).deliverable,false);
const origin=d.config.origin;
assert.equal(d.evaluate(origin,'Loughborough').zone.fee,2.90);
assert.equal(d.evaluate({lat:origin.lat-0.07,lng:origin.lng},'Mountsorrel').zone.name,'Mountsorrel');
assert.equal(d.evaluate({lat:origin.lat-0.20,lng:origin.lng},'Mountsorrel').deliverable,false);
const p=engine(data=>{data.delivery_zones.unshift({id:'testpoly',name:'Test polygon',fee:9,min:20,radiusKm:11,poly:[[52.78,-1.23],[52.79,-1.23],[52.79,-1.22],[52.78,-1.22]]})});
assert.equal(p.evaluate(center,'Loughborough').zone.id,'testpoly');
assert.notEqual(p.evaluate(origin,'Loughborough').zone.id,'testpoly');
console.log('PASS: postcode, existing fees/minimum, invalid coordinates, polygon priority, village radius, postcode mismatch and pin mismatch.');
console.log('Known discrepancy: old checkout £3.80 / £20 minimum; configured rules £3.50 / £10 for LE11 5RA. Do not merge before review.');
