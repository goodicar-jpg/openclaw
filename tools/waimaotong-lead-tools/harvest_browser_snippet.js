/*
Run this in Codex's Chrome/Node browser session after opening NetEase Foreign
Trade Tong customs results on the user's computer.

Prerequisite variables in the browser session:
  - browser: Chrome extension browser object
  - tab: claimed waimao.office.163.com tab

This code opens each company detail page, clicks the detail-page "联系人" tab,
and writes a JSON file with visible contact/company fields.
*/

const fs = await import("node:fs/promises");

const config = JSON.parse(
  await fs.readFile(
    "/Users/daniel/Desktop/水利气象采购商/外贸通自动补录代码/config.json",
    "utf8"
  )
);

function lines(text) {
  return String(text || "")
    .split(/\n+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

function dedupe(items) {
  const out = [];
  for (const item of items) {
    if (item && out[out.length - 1] !== item) out.push(item);
  }
  return out;
}

function valueAfter(text, label, stops) {
  const rows = lines(text);
  for (let i = 0; i < rows.length; i++) {
    if (rows[i] === label || rows[i].startsWith(label)) {
      let values = [];
      const rest = rows[i].slice(label.length).replace(/^[：: ]+/, "");
      if (rest) values.push(rest);
      for (let j = i + 1; j < Math.min(rows.length, i + 8); j++) {
        if (stops.some((stop) => rows[j].startsWith(stop))) break;
        if (["谷歌地图", "公司图", "数据问题反馈", "网站相关图片："].includes(rows[j])) break;
        values.push(rows[j]);
      }
      values = dedupe(values).filter((v) => v !== "-" && v !== "未公开");
      return values[0] || "记录页未显示";
    }
  }
  return "记录页未显示";
}

function extractEmails(text) {
  return dedupe(String(text).match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []);
}

function parseContacts(text) {
  const rows = lines(text);
  const emails = extractEmails(text);
  const contacts = [];
  const seen = new Set();
  const skip = new Set([
    "联系人",
    "海关数据",
    "社媒动态",
    "姓名/职位",
    "联系方式",
    "来源",
    "社交网站",
    "全部",
    "老板",
    "管理层",
    "采购",
    "其他",
    "深挖联系人",
    "一键营销",
    "录入更多联系人",
    "隐藏公共邮箱地址",
  ]);

  for (const email of emails.slice(0, 10)) {
    const idx = rows.findIndex((x) => x.toLowerCase().includes(email.toLowerCase()));
    if (idx < 0) continue;
    let prev = [];
    for (let j = idx - 1; j >= Math.max(0, idx - 8); j--) {
      const x = rows[j];
      if (skip.has(x) || x.includes("@") || /^\d+$/.test(x) || x.startsWith("共找到")) continue;
      prev.unshift(x);
      if (prev.length >= 4) break;
    }
    prev = dedupe(prev);
    const name = prev[0] || "记录页未显示姓名";
    let title = "";
    for (const p of prev.slice(1)) {
      if (p !== name) {
        title = p;
        break;
      }
    }
    const label = name + (title ? `（${title}）` : "");
    if (!seen.has(label)) {
      seen.add(label);
      contacts.push(label);
    }
  }
  return { contacts, emails };
}

async function openAndRead(company) {
  try {
    await tab.cua.keypress({ keys: ["Escape"] });
    await tab.playwright.waitForTimeout(500);
  } catch {}

  await tab.playwright.getByText(company, { exact: false }).first().click({ timeoutMs: 12000 });
  await tab.playwright.waitForTimeout(2500);

  const contactTabs = await tab.playwright.getByText("联系人", { exact: true }).all();
  for (let idx = contactTabs.length - 1; idx >= 0; idx--) {
    try {
      if (await contactTabs[idx].isVisible()) {
        await contactTabs[idx].click({ timeoutMs: 5000 });
        break;
      }
    } catch {}
  }
  await tab.playwright.waitForTimeout(2500);
  const text = await tab.playwright.locator("body").innerText({ timeoutMs: 15000 });
  const parsed = parseContacts(text);

  return {
    公司: company,
    联系人: parsed.contacts.length ? parsed.contacts.slice(0, 5).join("；") : "记录页未显示联系人姓名",
    邮箱: parsed.emails.length ? parsed.emails.slice(0, 8).join("；") : "记录页未显示",
    网站: valueAfter(text, "公司官网：", [
      "公司电话：",
      "品牌名称：",
      "成立年份：",
      "公司收入：",
      "员工数：",
      "SIC Code：",
      "NAICS Code：",
      "社媒：",
      "公司地址：",
    ]),
    WhatsApp: valueAfter(text, "公司电话：", [
      "品牌名称：",
      "成立年份：",
      "公司收入：",
      "员工数：",
      "SIC Code：",
      "NAICS Code：",
      "社媒：",
      "公司地址：",
    ]),
    地址: valueAfter(text, "公司地址：", ["谷歌地图", "公司图", "数据问题反馈", "网站相关图片："]),
    采购金额: valueAfter(text, "进口金额：", ["进口次数：", "最后进口时间：", "进口趋势"]),
  };
}

const output = [];
for (const company of config.companies) {
  try {
    const record = await openAndRead(company);
    output.push(record);
    console.log("OK", company, record.联系人);
  } catch (error) {
    output.push({ 公司: company, 错误: error.message });
    console.log("ERR", company, error.message);
  }
}

await fs.writeFile(config.output_json, JSON.stringify(output, null, 2));
console.log("saved", config.output_json);
