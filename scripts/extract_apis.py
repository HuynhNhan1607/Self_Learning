import json
import re

OUT = r"e:\Private_Convenience\Self_Learning\scripts\audit\api_and_mechanisms.txt"

def load(name):
    with open(rf"e:\Private_Convenience\Self_Learning\public\specs\{name}.json", encoding="utf-8") as f:
        return json.load(f)

lines = []

for doc_id, start_pg, end_pg in [
    ("com", 97, 139),
    ("pdur", 80, 96),
    ("canif", 78, 130),
    ("can", 51, 83),
]:
    d = load(doc_id)
    lines.append(f"\n================ {doc_id.upper()} CHAPTER 8 (p.{start_pg}-{end_pg}) ================")
    for pg in range(start_pg - 1, min(end_pg, len(d["pages"]))):
        lines.append(f"\n--- p.{pg+1} ---")
        lines.append(d["pages"][pg])

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))

print(f"Wrote {OUT} ({len(lines)} lines)")
