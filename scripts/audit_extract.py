import json
import os
import re

OUT = r"e:\Private_Convenience\Self_Learning\scripts\audit\comstack_facts.txt"

def load(name):
    with open(rf"e:\Private_Convenience\Self_Learning\public\specs\{name}.json", encoding="utf-8") as f:
        return json.load(f)

def find_section_pages(doc, title_sub):
    pages = []
    toc = doc["toc"]
    for idx, t in enumerate(toc):
        if title_sub.lower() in t["title"].lower():
            start = t["page"]
            end = toc[idx + 1]["page"] if idx + 1 < len(toc) else doc["pageCount"]
            pages.append((t["title"], start, min(end, start + 6)))
    return pages

lines = []

# 1. Layered Arch ComStack slides (p.39-67)
la = load("layered-arch")
lines.append("=== LAYERED ARCHITECTURE: COMMUNICATION STACK SLIDES (p.39-67) ===")
for i in range(38, min(68, len(la["pages"]))):
    p_lines = [l.strip() for l in la["pages"][i].splitlines() if l.strip()]
    lines.append(f"\n--- p.{i+1} ---")
    lines.extend(p_lines[:35])

# 2. For COM, PduR, CanIf, Can: extract Error classification, API signatures, Types, and Containers
for doc_id in ["com", "pdur", "canif", "can"]:
    d = load(doc_id)
    lines.append(f"\n\n============================================================")
    lines.append(f"{doc_id.upper()} | {d['file']} | {d['release']} | {d['pageCount']} pages")
    lines.append("============================================================")

    # Print Error classification pages
    for sec_title in ["Error classification", "Development Errors", "Runtime Errors", "Production Errors"]:
        for title, s, e in find_section_pages(d, sec_title):
            lines.append(f"\n[SECTION] {title} (p.{s}-{e})")
            for pg in range(s - 1, e):
                lines.append(f"--- p.{pg+1} ---")
                lines.append(d["pages"][pg])

    # Extract all [SWS_*] lines matching API Syntax / Service Name / Configuration containers
    lines.append(f"\n[API FUNCTIONS & TYPES in {doc_id.upper()}]")
    for t in d["toc"]:
        if t["title"].startswith("8.") and t["level"] <= 3:
            pg = t["page"] - 1
            text = d["pages"][pg]
            if pg + 1 < len(d["pages"]):
                text += "\n" + d["pages"][pg + 1]
            sws_m = re.search(r"\[(SWS_[A-Za-z0-9_]+)\]", text)
            syn_m = re.search(r"Syntax:\s*(.*?)(?:Service ID|Sync/Async|Parameters|\n\n)", text, re.S)
            sid_m = re.search(r"Service ID[^\n]*:\s*([^\n]+)", text)
            sync_m = re.search(r"Sync/Async:\s*([^\n]+)", text)
            reen_m = re.search(r"Reentrancy:\s*([^\n]+)", text)
            lines.append(f"  p.{t['page']} {t['title']} | {sws_m.group(1) if sws_m else '-'} | ID={sid_m.group(1).strip() if sid_m else '-'} | {sync_m.group(1).strip() if sync_m else '-'} | {reen_m.group(1).strip() if reen_m else '-'}")
            if syn_m:
                syn_clean = " ".join(syn_m.group(1).split())
                lines.append(f"    Syntax: {syn_clean[:300]}")

    lines.append(f"\n[CONTAINERS in {doc_id.upper()} Ch.10]")
    for t in d["toc"]:
        if t["title"].startswith("10.2") and t["level"] <= 3:
            lines.append(f"  p.{t['page']} {t['title']}")

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))

print(f"Wrote {OUT} ({os.path.getsize(OUT)} bytes, {len(lines)} lines)")
