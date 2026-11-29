import json
import re

OUT = r"e:\Private_Convenience\Self_Learning\scripts\audit\e2e_facts.txt"

def load(name):
    with open(rf"e:\Private_Convenience\Self_Learning\public\specs\{name}.json", encoding="utf-8") as f:
        return json.load(f)

lines = []

for doc_id in ["e2e-rs", "e2e-prs", "e2e-lib", "e2e-xf", "crc-lib"]:
    d = load(doc_id)
    lines.append(f"\n============================================================")
    lines.append(f"{doc_id.upper()} | {d['file']} | DocID {d['docId']} | {d['release']} | {d['pageCount']} pages | {len(d['allSwsIds'])} Reqs")
    lines.append("============================================================")
    for t in d["toc"]:
        if t["level"] <= 3:
            lines.append(f"  L{t['level']} p.{t['page']}: {t['title']}")

# Extract exact API syntax blocks from e2e-lib, e2e-xf, crc-lib
for doc_id in ["e2e-lib", "e2e-xf", "crc-lib"]:
    d = load(doc_id)
    full = "\n".join(d["pages"])
    lines.append(f"\n*** {doc_id.upper()} SYNTAX & ERRORS ***")
    for m in re.finditer(r"\[((?:SWS|PRS)_[A-Za-z0-9_]+)\].*?(?:Service Name|Name)\s*\n\s*([^\n]+).*?Syntax\s*\n\s*(.*?)(?:\n\s*(?:Service ID|Sync/Async|Parameters))", full, re.S):
        syn = " ".join(m.group(3).split())
        if len(syn) < 350:
            lines.append(f"  {m.group(1)} | {m.group(2).strip()} | {syn}")
    for err_kw in ["Development Errors", "Runtime Errors", "Error classification"]:
        for idx, p in enumerate(d["pages"]):
            if err_kw in p:
                lines.append(f"  [ERR p.{idx+1}] " + " | ".join([l.strip() for l in p.splitlines() if "E2E" in l or "CRC" in l or "0x" in l][:15]))

# Extract CRC polynomials & test vectors from crc-lib
crc = load("crc-lib")
lines.append("\n*** CRC POLYNOMIALS & CHECK VALUES ***")
for idx, p in enumerate(crc["pages"]):
    if any(k in p for k in ["Polynomial", "Initial value", "XOR value", "Check", "0x1D", "0x2F", "0x1021", "0x04C11DB7", "0xF4ACFB13", "0x42F0E1EB"]):
        lines.append(f"--- CRC p.{idx+1} ---")
        lines.append(p)

# Extract E2E Profile summary & SM parameters from e2e-prs
prs = load("e2e-prs")
lines.append("\n*** E2E PRS PROFILES OVERVIEW & SM ***")
for t in prs["toc"]:
    if t["level"] <= 2 and any(k in t["title"] for k in ["Profile", "State Machine", "Overview"]):
        pg = t["page"]
        lines.append(f"--- PRS {t['title']} (p.{pg}) ---")
        lines.append(prs["pages"][pg - 1][:1600])

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))

print(f"Wrote {OUT} ({len(lines)} lines)")
