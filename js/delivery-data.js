/* ============================================================
   White Horse & Noodle Bar — 配送区域設定 (Delivery zones)
   ------------------------------------------------------------
   配送规则的正本在 js/menu-data.js 里：
     RESTAURANT_DATA.delivery_zones   — 每个区域的收费 fee、最低消费 min、半径 radiusKm / 多边形 poly
     RESTAURANT_DATA.delivery_config  — 餐厅位置 origin、最远配送距离 maxRadiusKm、允许的邮编 allowedOutcodes
   这个文件只放「界面显示」相关的小设定，方便店主修改。
   ============================================================ */
window.DELIVERY_UI = {
  // 地图和提示里显示的距离单位：'miles'（英里）或 'km'（公里）
  unit: 'miles',

  // Google 地图自动完成建议里优先显示的范围（市中心 + 25km）
  searchBiasKm: 25,

  // 地图选点时的默认缩放级别
  defaultZoom: 16
};
