// ============================================================
//  White Horse & Noodle Bar — 云订单设置 (Cloud orders setup)
//  填好下面的 4 个值，网站下单才会自动出现在你的订单面板。
//  怎么拿到这 4 个值：见聊天里我给你的"设置步骤"（第 3 步）。
// ============================================================
//  如果 apiKey 留空，网站无法提交网上订单或订台。
window.FB_CONFIG = {
  apiKey: "AIzaSyBTmhOUn7ios6aH_CE4cKOIUOnyHVzDbuA",            // 例：AIzaSyA1B2C3D4... （Firebase 项目 Web API key）
  authDomain: "white-horse-pos.firebaseapp.com",        // 例：white-horse-orders.firebaseapp.com
  databaseURL: "https://white-horse-pos-default-rtdb.europe-west1.firebasedatabase.app",       // 例：https://white-horse-orders-default-rtdb.firebaseio.com
  appId: "1:465852787560:web:8efb219b581f9a8d4e84dd",
  projectId: "white-horse-pos"          // 例：white-horse-orders
};

// URL query keys are not access controls. Firebase rules restrict the dashboard.

// ============================================================
//  Google Maps 设置（地址自动完成 + 地图选点 + 配送范围）
// ============================================================
//  在 Google Cloud Console 开通「Google Maps JavaScript API」并开启结算，
//  然后把 API Key 填在这里。需要启用：
//    - Maps JavaScript API
//    - Places API (New)        （地址自动完成 / 地址搜索）
//    - Geocoding API           （拖动/点击地图后反查地址）
//  安全建议：在 Google Cloud 里把这个 Key 的「网站限制」设为
//    https://www.whitehorsenoodlebar.co.uk/*
//    https://koay1974.github.io/*
//    http://localhost:8877/*
//  等你的正式域名。注意：file:// 打开的 index-single.html 会被 Key 的网站限制拦截，
//  所以单文件预览时 Google 地图会自动退回「开放式地图模式」。
//  如果留空，网站仍然可以手动填写地址（传统流程）。
window.MAPS_CONFIG = {
  apiKey: ""
};
