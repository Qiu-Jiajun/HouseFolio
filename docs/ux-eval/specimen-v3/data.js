/* HouseFolio G2 specimen data — shapes follow RC1 `src/types/listing.ts`.
 * Cost and veto logic mirror RC1 `lib/algorithm/cost.ts` and `veto.ts`
 * so that the numbers on the cards are the numbers RC1 would compute.
 * Specimen clock: 2026-12-02 (Wed) 15:48. Not product code. */
(function () {
  const NOW = new Date("2026-12-02T15:48:00+08:00");

  const prefs = {
    maxMonthlyCost: 7000,
    maxCommuteMinutes: 45,
    requireCivilUtilities: true,
    requireElevator: true,
    excludeSublease: true,
    commuteAggregationMode: "dual_max",
  };

  // rc1 zh-cn.ts rentalTerms.options
  const T = {
    paymentCycle: { deposit1_pay1: "押一付一", deposit1_pay3: "押一付三", deposit1_pay6: "押一付六", deposit1_pay12: "押一付十二", deposit2_pay1: "押二付一", deposit2_pay3: "押二付三", other: "其他押付方式" },
    utilityType: { civil: "民水民电", commercial: "商水商电", mixed: "商民混合水电", submetered: "分表计费", unknown: "水电计费待确认" },
    hasElevator: { yes: "有电梯", no: "步梯", unknown: "电梯待确认" },
    orientation: { south: "朝南", south_north: "南北向", east: "朝东", west: "朝西", north: "朝北", other: "其他朝向" },
    ownershipType: { landlord_direct: "房东直租", managed_brand: "品牌托管", sublease: "转租", agency: "中介出租", unknown: "出租方待确认" },
  };

  const L = (o) => Object.assign({ rentalType: "entire", sourcePlatform: "beike", agencyFeeMonths: 0, serviceFeeMonthly: 0, propertyFeeMonthly: 0, heatingFeeAnnual: 0 }, o);

  const listings = [
    L({ id: "l16", tagNo: 16, title: "望京 · 花家地北里一居", district: "朝阳", addressHint: "花家地北里", layout: "1室1厅", area: 48, rent: 7200,
      paymentCycle: "deposit1_pay3", propertyFeeMonthly: 120, utilityType: "civil", hasElevator: "yes", orientation: "south", ownershipType: "landlord_direct", floorInfo: "9/18层",
      anchors: [["公司", 22], ["学校", 41]], commuteSource: "cachedTransit", status: "watching", plannedAt: "2026-12-02T16:30", located: true,
      expectationRating: 4, preVisitMemo: "问清楚物业费是否含暖气；看下北侧卧室有没有噪音", photo: true, compositeScore: 7.4, createdAt: "2026-12-01T21:10" }),
    L({ id: "l15", tagNo: 15, title: "五道口 · 华清嘉园一居", district: "海淀", addressHint: "成府路华清嘉园", layout: "1室1厅", area: 52, rent: 6800,
      paymentCycle: "deposit1_pay3", utilityType: "civil", hasElevator: "yes", orientation: "south", ownershipType: "landlord_direct", floorInfo: "12/16层",
      anchors: [["公司", 18], ["学校", 12]], commuteSource: "cachedTransit", status: "shortlisted", viewedAt: "2026-11-28T15:10", located: true,
      expectationRating: 5, overallRating: 4, postVisitImpression: "采光很好，厨房偏小；房东好沟通，可以月底入住", photo: true, compositeScore: 8.2, createdAt: "2026-11-30T20:02" }),
    L({ id: "l14", tagNo: 14, title: "双井 · 富力城开间", district: "朝阳", addressHint: "东三环中路富力城", layout: "开间", area: 38, rent: 6200,
      paymentCycle: "deposit1_pay1", serviceFeeMonthly: 300, utilityType: "commercial", hasElevator: "yes", orientation: "west", ownershipType: "managed_brand", floorInfo: "21/28层",
      anchors: [["公司", 15], ["学校", 44]], commuteSource: "cachedTransit", status: "visited", viewedAt: "2026-11-30T11:00", located: true,
      expectationRating: 3, overallRating: 3, postVisitImpression: "西晒明显，服务费每月 300", photo: true, compositeScore: 6.8, createdAt: "2026-11-29T22:40" }),
    L({ id: "l128", tagNo: 128, title: "回龙观 · 龙泽苑两居", district: "昌平", addressHint: "龙泽苑东区", layout: "2室1厅", area: 72, rent: 5200,
      paymentCycle: "deposit1_pay3", agencyFeeMonths: 1, utilityType: "civil", hasElevator: "no", orientation: "south_north", ownershipType: "agency", floorInfo: "5/6层",
      anchors: [["公司", 52], ["学校", 35]], commuteSource: "cachedTransit", status: "watching", located: false,
      photo: false, compositeScore: 6.1, createdAt: "2026-11-29T09:15", note128: true }),
    L({ id: "l12", tagNo: 12, title: "安贞 · 外馆斜街三居主卧", district: "东城", addressHint: "外馆斜街", layout: "3室1厅", area: 22, rent: 3900, rentalType: "shared",
      paymentCycle: "deposit1_pay3", utilityType: "mixed", hasElevator: "no", orientation: "south", ownershipType: "sublease", floorInfo: "4/6层",
      commuteMinutes: 33, commuteSource: "listing", status: "watching", plannedAt: "2026-12-03T10:00", located: true,
      expectationRating: 3, photo: false, compositeScore: 5.9, createdAt: "2026-11-28T19:30" }),
    L({ id: "l11", tagNo: 11, title: "团结湖 · 水碓子两居", district: "朝阳", addressHint: "水碓子东路", layout: "2室1厅", area: 65, rent: 7800,
      paymentCycle: "deposit1_pay3", agencyFeeMonths: 1, utilityType: "civil", hasElevator: "yes", orientation: "south_north", ownershipType: "agency", floorInfo: "7/14层",
      anchors: [["公司", 26], ["学校", 30]], commuteSource: "cachedTransit", status: "shortlisted", viewedAt: "2026-11-27T19:20", located: true,
      expectationRating: 4, overallRating: 5, preVisitMemo: "问能不能押一付一", postVisitImpression: "南北通透，楼下就是公园；中介费一个月，想再谈", photo: true, compositeScore: 7.9, createdAt: "2026-11-27T12:05" }),
    L({ id: "l10", tagNo: 10, title: "苏州桥 · 万泉新新家园一居", district: "海淀", addressHint: "万泉河路", layout: "1室1厅", area: 55, rent: 6900,
      paymentCycle: "deposit2_pay1", propertyFeeMonthly: 150, utilityType: "civil", hasElevator: "yes", orientation: "east", ownershipType: "landlord_direct", floorInfo: "3/24层",
      anchors: [["公司", 28], ["学校", 20]], commuteSource: "cachedTransit", status: "watching", plannedAt: "2026-12-04T19:00", located: true,
      expectationRating: 4, photo: false, compositeScore: 7.2, createdAt: "2026-11-26T23:00" }),
    L({ id: "l9", tagNo: 9, title: "劲松 · 劲松八区一居", district: "朝阳", addressHint: "劲松南路", layout: "1室1厅", area: 42, rent: 5600,
      paymentCycle: "deposit1_pay3", agencyFeeMonths: 1, heatingFeeAnnual: 2400, utilityType: "civil", hasElevator: "no", orientation: "south", ownershipType: "agency", floorInfo: "6/6层",
      commuteMinutes: 31, commuteSource: "listing", status: "visited", viewedAt: "2026-11-29T10:30", located: true,
      expectationRating: 3, overallRating: 2, postVisitImpression: "六楼没电梯，卫生间返味", photo: true, compositeScore: 6.0, createdAt: "2026-11-25T18:44" }),
    L({ id: "l8", tagNo: 8, title: "亮马桥 · 使馆区开间", district: "朝阳", addressHint: "亮马桥路", layout: "开间", area: 45, rent: 8900,
      paymentCycle: "deposit1_pay1", serviceFeeMonthly: 445, utilityType: "civil", hasElevator: "yes", orientation: "south", ownershipType: "managed_brand", floorInfo: "15/22层",
      anchors: [["公司", 18], ["学校", 47]], commuteSource: "cachedTransit", status: "visited", viewedAt: "2026-12-02T14:10", plannedAt: "2026-12-02T14:00", located: true,
      expectationRating: 4, overallRating: 3, photo: true, compositeScore: 6.6, createdAt: "2026-11-24T08:20" }),
    L({ id: "l7", tagNo: 7, title: "牡丹园 · 北影小区两居", district: "海淀", addressHint: "北土城西路", layout: "2室1厅", area: 60, rent: 6600,
      paymentCycle: "deposit1_pay3", utilityType: "civil", hasElevator: "yes", orientation: "south_north", ownershipType: "landlord_direct", floorInfo: "8/12层",
      anchors: [["公司", 35], ["学校", 16]], commuteSource: "cachedTransit", status: "watching", plannedAt: "2026-12-02T18:00", located: false,
      expectationRating: 3, preVisitMemo: "约了房东本人；带卷尺量次卧", photo: false, compositeScore: 7.0, createdAt: "2026-11-22T21:30" }),
    L({ id: "l6", tagNo: 6, title: "和平里 · 和平里七区一居", district: "东城", addressHint: "和平里北街", layout: "1室1厅", area: 40, rent: 5900,
      paymentCycle: "deposit1_pay3", agencyFeeMonths: 1, utilityType: "civil", hasElevator: "unknown", orientation: "north", ownershipType: "agency",
      commuteMinutes: 29, commuteSource: "listing", status: "draft", located: false,
      photo: false, compositeScore: undefined, createdAt: "2026-11-21T13:00" }),
    L({ id: "l4", tagNo: 4, title: "西二旗 · 智学苑两居", district: "海淀", addressHint: "西二旗中路", layout: "2室1厅", area: 68, rent: 6400,
      paymentCycle: "deposit1_pay3", utilityType: "civil", hasElevator: "yes", orientation: "south", ownershipType: "landlord_direct", floorInfo: "10/18层",
      commuteMinutes: 12, commuteSource: "cachedTransit", status: "shortlisted", viewedAt: "2026-11-25T20:00", located: true,
      expectationRating: 3, overallRating: 4, postVisitImpression: "离公司近，小区安静；家具旧", photo: true, compositeScore: 8.0, createdAt: "2026-11-18T10:10" }),
    L({ id: "l3", tagNo: 3, title: "酒仙桥 · 将台西路一居", district: "朝阳", addressHint: "将台西路", layout: "1室1厅", area: 50, rent: 6100,
      paymentCycle: "deposit1_pay6", utilityType: "civil", hasElevator: "yes", orientation: "east", ownershipType: "landlord_direct", floorInfo: "4/11层",
      commuteMinutes: 38, commuteSource: "listing", status: "watching", plannedAt: "2026-12-06T11:00", located: true,
      expectationRating: 3, photo: false, compositeScore: 6.9, createdAt: "2026-11-16T09:00" }),
    L({ id: "l2", tagNo: 2, title: "上地 · 东馨园两居", district: "海淀", addressHint: "上地东路", layout: "2室1厅", area: 75, rent: 5800,
      paymentCycle: "deposit1_pay3", utilityType: "submetered", hasElevator: "yes", orientation: "south_north", ownershipType: "landlord_direct",
      anchors: [["公司", 14], ["学校", 33]], commuteSource: "cachedTransit", status: "watching", located: true,
      expectationRating: 4, photo: false, compositeScore: 7.1, createdAt: "2026-11-15T17:45" }),
    L({ id: "l1", tagNo: 1, title: "国贸 · 建外SOHO开间", district: "朝阳", addressHint: "东三环中路建外SOHO", layout: "开间", area: 40, rent: 7600,
      paymentCycle: "deposit1_pay1", serviceFeeMonthly: 380, utilityType: "commercial", hasElevator: "yes", orientation: "west", ownershipType: "managed_brand", floorInfo: "18/32层",
      anchors: [["公司", 9], ["学校", 52]], commuteSource: "cachedTransit", status: "watching", plannedAt: "2026-11-30T15:00", located: true,
      expectationRating: 2, photo: false, compositeScore: 5.8, createdAt: "2026-11-14T22:00" }),
    // rejected — hidden from the default 进行中 view, counted in 已排除
    L({ id: "l5", tagNo: 5, title: "青年路 · 华纺易城一居", district: "朝阳", addressHint: "青年路", layout: "1室1厅", area: 46, rent: 5300,
      paymentCycle: "deposit1_pay3", utilityType: "civil", hasElevator: "yes", orientation: "east", ownershipType: "agency",
      commuteMinutes: 40, status: "rejected", viewedAt: "2026-11-20T19:00", located: true, expectationRating: 3, overallRating: 2,
      postVisitImpression: "楼间距太近", photo: true, createdAt: "2026-11-15T09:00" }),
    L({ id: "l13", tagNo: 13, title: "北苑 · 北苑家园两居", district: "朝阳", addressHint: "北苑路", layout: "2室1厅", area: 70, rent: 5500,
      paymentCycle: "deposit1_pay3", utilityType: "civil", hasElevator: "yes", orientation: "south", ownershipType: "agency",
      commuteMinutes: 48, status: "rejected", plannedAt: "2026-11-30T10:00", located: true, expectationRating: 3, photo: false, createdAt: "2026-11-28T08:00" }),
    L({ id: "l17", tagNo: 17, title: "天通苑 · 东三区两居", district: "昌平", addressHint: "天通苑东三区", layout: "2室1厅", area: 80, rent: 4600,
      paymentCycle: "deposit1_pay3", utilityType: "civil", hasElevator: "no", orientation: "south_north", ownershipType: "agency",
      commuteMinutes: 58, status: "rejected", located: false, photo: false, createdAt: "2026-12-01T08:00" }),
  ];

  /* ---------- RC1 cost (lib/algorithm/cost.ts) ---------- */
  const payTerms = { deposit1_pay1: [1, 1], deposit1_pay3: [1, 3], deposit1_pay6: [1, 6], deposit1_pay12: [1, 12], deposit2_pay1: [2, 1], deposit2_pay3: [2, 3] };
  const surcharge = { civil: 0, commercial: 250, mixed: 150, submetered: 150, unknown: 0 };
  function cost(l) {
    if (!(l.rent > 0)) return undefined;
    const agencyOne = Math.round(l.rent * (l.agencyFeeMonths || 0));
    const agencyMonthly = Math.round(agencyOne / 12);
    const heatingMonthly = Math.round((l.heatingFeeAnnual || 0) / 12);
    const contractual = l.rent + l.serviceFeeMonthly + l.propertyFeeMonthly + heatingMonthly + agencyMonthly;
    const util = surcharge[l.utilityType || "unknown"];
    const effective = contractual + util;
    const t = payTerms[l.paymentCycle];
    const initial = t ? l.rent * (t[0] + t[1]) + agencyOne + l.serviceFeeMonthly * t[1] : undefined;
    return { rent: l.rent, agencyOne, agencyMonthly, service: l.serviceFeeMonthly, property: l.propertyFeeMonthly, heatingMonthly, contractual, util, effective,
      hidden: effective - l.rent, perSqm: l.area ? +(effective / l.area).toFixed(1) : undefined, deposit: t && t[0], first: t && t[1], initial,
      flags: [l.utilityType === "commercial" && "商水商电，水电按商业价计", l.utilityType === "submetered" && "分表计费，单价需确认",
        initial !== undefined && initial >= 4 * l.rent && "签约首笔超过 4 个月租金", l.hasElevator === "no" && "步梯楼，搬家和日常上下楼成本高",
        l.ownershipType === "sublease" && "转租房源，请核验原房东授权"].filter(Boolean) };
  }

  /* ---------- commute aggregation (dual_max for this specimen) ---------- */
  function commute(l) {
    if (l.anchors) return { minutes: Math.max(...l.anchors.map((a) => a[1])), basis: "最长一方通勤", summary: l.anchors.map((a) => `${a[0]} ${a[1]} 分钟`).join(" / ") };
    return l.commuteMinutes !== undefined ? { minutes: l.commuteMinutes } : undefined;
  }

  /* ---------- RC1 veto + C3 priority ---------- */
  const VETO_RANK = { budget: 1, utilities: 2, sublease: 2, commute: 3, elevator: 4 };
  function vetoes(l) {
    const out = [];
    const c = cost(l); const m = commute(l);
    if (c && c.effective > prefs.maxMonthlyCost) out.push({ code: "budget", text: `超预算 +¥${(c.effective - prefs.maxMonthlyCost).toLocaleString("zh-CN")}` });
    if (m && m.minutes > prefs.maxCommuteMinutes) out.push({ code: "commute", text: `超通勤 +${m.minutes - prefs.maxCommuteMinutes} 分钟` });
    if (["commercial", "mixed", "submetered"].includes(l.utilityType)) out.push({ code: "utilities", text: l.utilityType === "commercial" ? "商水商电" : l.utilityType === "mixed" ? "商民混合水电" : "分表计费" });
    if (l.hasElevator === "no") out.push({ code: "elevator", text: "无电梯" });
    if (l.ownershipType === "sublease") out.push({ code: "sublease", text: "转租房源" });
    // stable sort: same rank keeps RC1 push order
    return out.map((v, i) => [v, i]).sort((a, b) => VETO_RANK[a[0].code] - VETO_RANK[b[0].code] || a[1] - b[1]).map((x) => x[0]);
  }

  function keyTerms(l) {
    return [l.paymentCycle && T.paymentCycle[l.paymentCycle], l.utilityType && T.utilityType[l.utilityType], l.hasElevator && T.hasElevator[l.hasElevator], l.orientation && T.orientation[l.orientation]].filter(Boolean);
  }
  function allTerms(l) {
    const t = keyTerms(l);
    if (l.ownershipType) t.push(T.ownershipType[l.ownershipType]);
    if (l.floorInfo) t.push(l.floorInfo);
    t.push(l.agencyFeeMonths === 0 ? "免中介费" : `中介费 ${l.agencyFeeMonths} 个月租金`);
    if (l.serviceFeeMonthly) t.push(`服务费 ${l.serviceFeeMonthly} 元/月`);
    if (l.propertyFeeMonthly) t.push(`物业费 ${l.propertyFeeMonthly} 元/月`);
    if (l.heatingFeeAnnual) t.push(`取暖费 ${l.heatingFeeAnnual} 元/年`);
    return t;
  }

  const tagColor = (n) => ((n - 1) % 8) + 1;
  const tagLabel = (n) => (n < 100 ? String(n).padStart(2, "0") : String(n));
  const yuan = (n) => "¥" + n.toLocaleString("zh-CN");
  const CN_NUM = ["零", "一", "两", "三", "四", "五"];
  // A20: Smiley Sans only for controlled vocabulary — parse N室 or 开间, else fall back to system font
  function layoutWord(layout) {
    if (/开间|单间/.test(layout)) return { word: "开间", controlled: true };
    const m = /^(\d)室/.exec(layout);
    if (m && +m[1] <= 5) return { word: CN_NUM[+m[1]] + "居", controlled: true };
    return { word: layout, controlled: false };
  }

  const viewed = (l) => !!l.viewedAt; // RC1 isListingViewed: viewedAt or viewedWithoutTime; rejected never implies viewed
  const d = (s) => new Date(s + ":00+08:00");
  function md(s) { const x = d(s); return `${x.getMonth() + 1}月${x.getDate()}日`; }
  function hm(s) { return s.slice(11, 16); }
  function dayDiff(s) { const a = new Date(NOW); a.setHours(0, 0, 0, 0); const b = d(s); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 864e5); }
  const VIEWING_ONSITE_WINDOW_MIN = 90;

  function progress(l) {
    if (l.status === "draft") return { kind: "todo", text: "待补全" };
    if (viewed(l)) return { kind: "seen", text: "已看 " + (dayDiff(l.viewedAt) === 0 ? "今天" : md(l.viewedAt)) };
    if (l.plannedAt) {
      const diff = dayDiff(l.plannedAt);
      const passed = d(l.plannedAt).getTime() + VIEWING_ONSITE_WINDOW_MIN * 6e4 < NOW.getTime();
      if (passed) return { kind: "late", text: "约看已过 " + md(l.plannedAt) };
      return { kind: "plan", text: (diff === 0 ? "今天 " : diff === 1 ? "明天 " : md(l.plannedAt) + " ") + hm(l.plannedAt) };
    }
    return null;
  }

  window.HF = { NOW, prefs, listings, cost, commute, vetoes, keyTerms, allTerms, tagColor, tagLabel, yuan, layoutWord, viewed, md, hm, dayDiff, progress, VIEWING_ONSITE_WINDOW_MIN, T };
})();
