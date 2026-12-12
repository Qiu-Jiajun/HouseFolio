/* Shared shell for G2 specimens: skip link, top bar, mobile dock, A/B title switch.
 * Rulings: D7 nav label 「房源」; A16/pitfall 2 mobile top bar = 搜索 · 合同 · 设置;
 * pitfall 3 skip link → #main-content; B2 title A/B via ?title=smiley. */
(function () {
  const q = new URLSearchParams(location.search);
  if (q.get("title") === "smiley") document.documentElement.classList.add("title-smiley");
  const current = document.body.dataset.page;
  const nav = [["portfolio", "房源", "portfolio.html", "list"], ["viewing", "看房", "viewing.html", "calendar"], ["compare", "比较", "#", "compare"], ["map", "地图", "#", "map"]];
  const ic = (id, cls = "icon") => `<svg class="${cls}" aria-hidden="true"><use href="icons.svg#${id}"/></svg>`;
  const header = `
<a class="skip" href="#main-content">跳到主要内容</a>
<header class="topbar">
  <div class="topbar-inner">
    <a class="brand" href="portfolio.html" aria-label="HouseFolio 首页"><span class="brand-mark" aria-hidden="true"></span><span class="brand-word">HouseFolio</span></a>
    <nav class="nav" aria-label="主导航">
      ${nav.map(([k, label, href]) => `<a href="${href}"${k === current ? ' aria-current="page"' : ""}>${label}</a>`).join("")}
    </nav>
    <button class="search" type="button" aria-haspopup="dialog">${ic("search", "icon icon-sm")}搜索房源、#编号或命令<span class="kbd">Ctrl K</span></button>
    <div class="top-actions">
      <button class="icon-btn m-only-search" type="button" aria-label="搜索" aria-haspopup="dialog">${ic("search")}</button>
      <a class="m-entry" href="#">${ic("shield")}合同</a>
      <a class="btn btn-quiet btn-sm hide-m" href="#">${ic("shield", "icon icon-sm")}签约检查</a>
      <a class="icon-btn" href="#" aria-label="设置">${ic("gear")}</a>
      <a class="btn btn-primary btn-sm" href="#">${ic("plus", "icon icon-sm")}添加房源</a>
    </div>
  </div>
</header>`;
  document.body.insertAdjacentHTML("afterbegin", header);
  if (!document.body.dataset.nodock) {
    const dock = `
<nav class="dock dock-m" aria-label="主导航（手机）">
  <a href="portfolio.html"${current === "portfolio" ? ' aria-current="page"' : ""}>${ic("list")}房源</a>
  <a href="viewing.html"${current === "viewing" ? ' aria-current="page"' : ""}>${ic("calendar")}看房</a>
  <a class="dock-add" href="#" aria-label="添加房源">${ic("plus")}</a>
  <a href="#">${ic("compare")}比较</a>
  <a href="#">${ic("map")}地图</a>
</nav>`;
    document.body.insertAdjacentHTML("beforeend", dock);
  }
  document.body.insertAdjacentHTML("beforeend", `<span class="ab-flag">中文标题：${q.get("title") === "smiley" ? "B · 得意黑" : "A · 系统黑体 700"}</span>`);
  window.HFicon = ic;
})();
