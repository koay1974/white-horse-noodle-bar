# Delivery checkout review / 送餐地图升级（待确认）
- Full street/house number + town + postcode + optional access details → local postcode centroid → interactive map with draggable marker → quote + confirm. No new paid API key, no change to Firebase.
- The geodata is a postcode centroid, not a house-level database. The supplied address stays intact; only coordinates are adjusted. The optional skip uses the postcode position and explicitly marks the location unverified. Unsupported postcodes and outside-zone quotes cannot be submitted. Pin moves over 2 km from postcode centre are rejected; call the restaurant for exceptional cases.
- Pricing uses existing rules; no actual tariff or boundaries changed. Configured polygons take priority and don't fall through to a radius if outside their boundary. Village-name fallback is temporary and must be replaced with confirmed polygons.
- Old Foodbooking test: LE11 5RA £3.80, minimum £20. Current config: £3.50, minimum £10. Do not deploy until actual historic delivery zone boundaries and tariff priority are confirmed. In particular Mountsorrel has no polygon coordinates yet.
- Before going live, verify map tile service suitability for business traffic and validate orders/fees on a trusted backend or by staff before accepting. No production transaction was sent. 
- Run `node tests/delivery-regression.cjs`. JS syntax and deterministic rule tests passed; no physical mobile/GPS or live Firebase test.
- 中文：保留现有的收费配置、订单格式、账号、支付方式，无需修改 Firebase 权限。先在测试分支查看，确认实际配送边界后才合并上线。邮编中心非门牌精确坐标，手动确认定位仍需客户核对。

## 2026-12-23 live legacy checkout verification / 营业时间实测

No real order submitted; only cart and address/map quote checks. The Info map lists six nested circles and four individually drawn areas (ten fee entries; two £5.50 entries and two cyan entries £5.95/£6.85). The legacy interface geocodes the full street/town/postcode, opens a draggable pin, displays Done after movement, and supports Skip (unconfirmed exact location). Legacy checks minimum order after applying the destination's zone.

| Test postcode / locality | Old fee / minimum | Current candidate fee / minimum |
|---|---:|---:|
| LE11 5RA / Loughborough | £3.80 / £20 | £3.50 / £10 |
| LE12 7DB / Mountsorrel Memorial Centre | £6.85 / £35 | £6.85 / £35 |
| LE12 9AN / Shepshed Library | £5.50 / £35 | £5.50 / £35 |
| LE12 8PZ / Barrow upon Soar Library | £5.85 / £30 | £4.40 / £25 |
| LE12 7RS / Sileby Library | £6.85 / £35 | outside delivery area |

Legacy quote references are individual address samples, not proof that the entire same postcode or village has the same rate. Initial public map-centre coordinates are approximate; exact selected pin for Mountsorrel was moved slightly. No personal customer address/contact is stored here.

Run `node tests/foodbooking-parity.cjs` to check five observed quotes. Expected current outcome: 2 matched, 3 mismatched; exit code 1 is a release gate. Do not fix such mismatches with broad town-name rules or approximate radius guesses. Obtain merchant delivery zone settings (centre, true radius per circle, polygon vertices, rate/minimum, overlap priority) before replacing production pricing. 
