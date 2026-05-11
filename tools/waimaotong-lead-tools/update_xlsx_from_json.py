#!/usr/bin/env python3
"""Write NetEase Foreign Trade Tong detail/contact JSON back into a lead workbook."""

import argparse
import json
from pathlib import Path

from openpyxl import load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter


MISSING = "记录页未显示"
MISSING_NAME = "记录页未显示联系人姓名"


def load_config(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def clean_phone(value):
    value = (value or "").strip()
    if not value or value in {"-", "未公开"} or "税号" in value:
        return MISSING
    return value


def update_workbook(config_path, data_path=None, output_path=None):
    config = load_config(config_path)
    xlsx_path = Path(config["input_xlsx"]).expanduser()
    json_path = Path(data_path or config["output_json"]).expanduser()
    save_path = Path(output_path).expanduser() if output_path else xlsx_path

    records = {item["公司"]: item for item in json.loads(json_path.read_text(encoding="utf-8"))}
    wb = load_workbook(xlsx_path)
    ws = wb[config.get("sheet_name") or wb.sheetnames[0]]

    headers = [ws.cell(1, c).value for c in range(1, ws.max_column + 1)]
    col = {h: i + 1 for i, h in enumerate(headers)}
    required = ["公司", "国家", "联系人", "网站", "邮箱", "地址", "WhatsApp"]
    for idx, header in enumerate(required, 1):
        ws.cell(1, idx).value = header
    headers = [ws.cell(1, c).value for c in range(1, ws.max_column + 1)]
    col = {h: i + 1 for i, h in enumerate(headers)}

    for row in range(2, ws.max_row + 1):
        company = ws.cell(row, col["公司"]).value
        rec = records.get(company)
        if not rec:
            continue
        ws.cell(row, col["联系人"]).value = rec.get("联系人") or MISSING_NAME
        ws.cell(row, col["网站"]).value = rec.get("网站") or MISSING
        ws.cell(row, col["邮箱"]).value = rec.get("邮箱") or MISSING
        ws.cell(row, col["地址"]).value = rec.get("地址") or MISSING
        ws.cell(row, col["WhatsApp"]).value = clean_phone(rec.get("WhatsApp"))
        if "采购金额" in col and rec.get("采购金额"):
            ws.cell(row, col["采购金额"]).value = rec["采购金额"]
        if "浏览状态" in col:
            ws.cell(row, col["浏览状态"]).value = "已在电脑网易外贸通打开公司详情页和联系人标签"
        if "外贸通操作" in col:
            ws.cell(row, col["外贸通操作"]).value = (
                "电脑已登录网易外贸通；客户发现 > 海关数据；点开公司详情页与联系人标签直接读取"
            )

    for c in range(1, ws.max_column + 1):
        ws.column_dimensions[get_column_letter(c)].width = [30, 16, 48, 32, 48, 52, 26][c - 1] if c <= 7 else 36
    for row in ws.iter_rows():
        for cell in row:
            cell.alignment = Alignment(vertical="top", wrap_text=True)
    for cell in ws[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="1F4E78")
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions

    wb.save(save_path)
    return save_path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", required=True, help="Path to config.json")
    parser.add_argument("--data", help="Path to harvested JSON; defaults to config output_json")
    parser.add_argument("--output", help="Output xlsx path; defaults to overwriting input_xlsx")
    args = parser.parse_args()
    print(update_workbook(args.config, args.data, args.output))


if __name__ == "__main__":
    main()
