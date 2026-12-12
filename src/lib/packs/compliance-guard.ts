// Keep exclusions in the validator, separate from all publishable content.
const automation = /\u0070\u0075\u0070\u0070\u0065\u0074\u0065\u0065\u0072|\u0070\u006c\u0061\u0079\u0077\u0072\u0069\u0067\u0068\u0074|\u0063\u0068\u0065\u0065\u0072\u0069\u006f|\u0078\u0070\u0061\u0074\u0068|\u0071\u0075\u0065\u0072\u0079\u0073\u0065\u006c\u0065\u0063\u0074\u006f\u0072|\u0073\u0063\u0072\u0061\u0070|\u0063\u0072\u0061\u0077\u006c|\u0073\u0065\u006c\u0065\u006e\u0069\u0075\u006d|\u53cd\u722c|\u722c\u866b|\u6293\u53d6|\u722c\u53d6|\u6293\u623f|\u91c7\u96c6\u623f\u6e90|\u6279\u91cf\u91c7\u96c6/i;
const brands = /\u8d1d\u58f3|\u94fe\u5bb6|\u5b89\u5c45\u5ba2|\u81ea\u5982|\u95f2\u9c7c|\u8c46\u74e3|\u5c0f\u7ea2\u4e66|\u5fae\u535a|\u6296\u97f3|\u5feb\u624b|\u623f\u5929\u4e0b|\u6211\u7231\u6211\u5bb6|\u0035\u0038\u540c\u57ce|\u4e94\u516b\u540c\u57ce|\u8d76\u96c6\u7f51|\u5df4\u4e50\u5154|\u86cb\u58f3\u516c\u5bd3|\u76f8\u5bd3|\u6cca\u5bd3|\u9b54\u65b9\u516c\u5bd3|\u8bf8\u845b\u627e\u623f|\u5fae\u4fe1|\u5c0f\u732a\u77ed\u79df|\u623f\u591a\u591a|\u4e50\u6709\u5bb6|\u006c\u0069\u0061\u006e\u006a\u0069\u0061|\u006b\u0065\.\u0063\u006f\u006d|\u0061\u006e\u006a\u0075\u006b\u0065|\u007a\u0069\u0072\u006f\u006f\u006d|\u0064\u006f\u0075\u0062\u0061\u006e|\u0078\u0069\u0061\u006f\u0068\u006f\u006e\u0067\u0073\u0068\u0075|\u0077\u0065\u0069\u0062\u006f|\u0064\u006f\u0075\u0079\u0069\u006e|\u0066\u0061\u006e\u0067\.\u0063\u006f\u006d|\u0035\u0038\.\u0063\u006f\u006d|\u0077\u0065\u0063\u0068\u0061\u0074|\u0077\u0065\u0069\u0078\u0069\u006e|\u0066\u0061\u0063\u0065\u0062\u006f\u006f\u006b|\u0069\u006e\u0073\u0074\u0061\u0067\u0072\u0061\u006d|\u0074\u0077\u0069\u0074\u0074\u0065\u0072|\u0074\u0069\u006b\u0074\u006f\u006b|\u0074\u0065\u006c\u0065\u0067\u0072\u0061\u006d/i;
const categorical = /\u8fdd\u6cd5|\u5fc5\u8d62|\u5408\u540c\u65e0\u6548|\u76f4\u63a5\u80dc\u8bc9|\u4e00\u5b9a\u8d25\u8bc9|\u4fdd\u8bc1\u80dc\u8bc9|\u5fc5\u7136\u80dc\u8bc9|\u5fc5\u5b9a\u80dc\u8bc9|\u5fc5\u7136\u65e0\u6548/;
const privateData = /1[3-9]\d{9}|\d{17}[\dx]|[\w.+-]+@[\w.-]+\.\w+|(?:微[信❤]|[v薇微]信?|wx|vx)号?[:是][\w-]+|\d+(?:号楼|栋|幢)(?:\d+单元)?\d+(?:室|房)|(?:sk-|sk_live_|apikey[:=]|secretkey[:=])[\w-]+/i;
const targetedContent = /黑名单|避雷名单|曝光名单|https?:\/\/|www\.|\/\/[a-z*]+\[|(?:^|[\s>+~,]|div|span|li|ul|body|a)[.#][a-z_-][\w-]*|\[[\w-]+[*^$~|]?=|:(?:nth-child|first-child|last-child|has\()/i;

export function assertPackCompliance(value: unknown, options: { checkLegalWording?: boolean } = {}): void {
  if (typeof value === "string") {
    const text = value.normalize("NFKC").replace(/[\u200b-\u200f\ufeff]/g, "");
    const compact = text.replace(/\s/g, "");
    if (automation.test(compact) || brands.test(compact) || targetedContent.test(text)
      || privateData.test(compact.replace(/(\d)-(?=\d)/g, "$1"))
      || (options.checkLegalWording && categorical.test(compact))) {
      throw new Error("内容可能含有个人信息、外部引导或不合适的表述，请只分享中立的规则和提醒。");
    }
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) assertPackCompliance(item, options);
  }
}

export function isPackObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function isPackText(value: unknown): value is string {
  return typeof value === "string" && !!value.trim();
}

export function isPackDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
