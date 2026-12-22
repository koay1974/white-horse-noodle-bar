# Delivery checkout review / 送餐地图升级（待确认）
- Full street/house number + town + postcode + optional access details → local postcode centroid → interactive map with draggable marker → quote + confirm. No new paid API key, no change to Firebase.
- The geodata is a postcode centroid, not a house-level database. The supplied address stays intact; only coordinates are adjusted. The optional skip uses the postcode position and explicitly marks the location unverified. Unsupported postcodes and outside-zone quotes cannot be submitted. Pin moves over 2 km from postcode centre are rejected; call the restaurant for exceptional cases.
- Pricing uses existing rules; no actual tariff or boundaries changed. Configured polygons take priority and don't fall through to a radius if outside their boundary. Village-name fallback is temporary and must be replaced with confirmed polygons.
- Old Foodbooking test: LE11 5RA £3.80, minimum £20. Current config: £3.50, minimum £10. Do not deploy until actual historic delivery zone boundaries and tariff priority are confirmed. In particular Mountsorrel has no polygon coordinates yet.
- Before going live, verify map tile service suitability for business traffic and validate orders/fees on a trusted backend or by staff before accepting. No production transaction was sent. 
- Run `node tests/delivery-regression.cjs`. JS syntax and deterministic rule tests passed; no physical mobile/GPS or live Firebase test.
- 中文：保留现有的收费配置、订单格式、账号、支付方式，无需修改 Firebase 权限。先在测试分支查看，确认实际配送边界后才合并上线。邮编中心非门牌精确坐标，手动确认定位仍需客户核对。
