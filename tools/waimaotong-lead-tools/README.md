# 网易外贸通海关数据联系人补录代码

用途：以后做 Wind Sensors、Breeze Sensors 等关键词时，先在网易外贸通打开：

客户发现 > 海关数据 > 按产品搜索 > 勾选排除物流公司

再逐条点公司名打开详情页，读取公司官网、电话、地址、采购金额，并点详情页里的“联系人”标签读取姓名、职位、邮箱。

## 文件

- `config.example.json`：配置模板，复制成 `config.json` 后修改关键词、Excel 路径、工作表名和公司名单。
- `update_xlsx_from_json.py`：把采集到的 JSON 写回 Excel。
- `harvest_browser_snippet.js`：在 Codex 的 Chrome/Node 浏览器控制里运行的采集代码片段。

## 使用方法

1. 打开网易外贸通，进入海关数据搜索结果页。
2. 复制 `config.example.json` 为 `config.json`，把公司名单改成表格里的公司名。
3. 在 Codex 里运行 `harvest_browser_snippet.js` 的代码，生成 JSON。
4. 写回 Excel：

```bash
python3 update_xlsx_from_json.py --config config.json
```

## 规则

- 联系人列只能写真实姓名/职位。
- 不要把“有联系人”“联系人入口”写进联系人列。
- 如果详情页联系人标签没有显示姓名，写：`记录页未显示联系人姓名`。
- 网站、邮箱、地址、WhatsApp/电话、采购金额只填外贸通详情页可见内容。
