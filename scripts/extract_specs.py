import json
import os
import re
import fitz

SOURCE_DIR = r"e:\Downloads"
PUBLIC_SPECS_DIR = r"e:\Private_Convenience\Self_Learning\public\specs"
AUDIT_OUT_DIR = r"e:\Private_Convenience\Self_Learning\scripts\audit"

DOCS = [
    {
        "id": "layered-arch",
        "file": "AUTOSAR_CP_EXP_LayeredSoftwareArchitecture.pdf",
        "title": "Layered Software Architecture",
        "docId": "53",
        "release": "R25-11",
        "kind": "EXP",
    },
    {
        "id": "com",
        "file": "AUTOSAR_CP_SWS_COM.pdf",
        "title": "Specification of Communication (COM)",
        "docId": "15",
        "release": "R24-11",
        "kind": "SWS",
    },
    {
        "id": "pdur",
        "file": "AUTOSAR_CP_SWS_PDURouter.pdf",
        "title": "Specification of PDU Router (PduR)",
        "docId": "35",
        "release": "R25-11",
        "kind": "SWS",
    },
    {
        "id": "canif",
        "file": "AUTOSAR_CP_SWS_CANInterface.pdf",
        "title": "Specification of CAN Interface (CanIf)",
        "docId": "12",
        "release": "R25-11",
        "kind": "SWS",
    },
    {
        "id": "can",
        "file": "AUTOSAR_CP_SWS_CANDriver.pdf",
        "title": "Specification of CAN Driver (Can)",
        "docId": "11",
        "release": "R25-11",
        "kind": "SWS",
    },
    {
        "id": "e2e-rs",
        "file": "AUTOSAR_FO_RS_E2E.pdf",
        "title": "Requirements on E2E (FO)",
        "docId": "847",
        "release": "R25-11",
        "kind": "RS",
    },
    {
        "id": "e2e-prs",
        "file": "AUTOSAR_FO_PRS_E2EProtocol.pdf",
        "title": "E2E Protocol Specification (FO)",
        "docId": "849",
        "release": "R25-11",
        "kind": "PRS",
    },
    {
        "id": "e2e-lib",
        "file": "AUTOSAR_CP_SWS_E2ELibrary.pdf",
        "title": "Specification of E2E Library",
        "docId": "428",
        "release": "R25-11",
        "kind": "SWS",
    },
    {
        "id": "e2e-xf",
        "file": "AUTOSAR_CP_SWS_E2ETransformer.pdf",
        "title": "Specification of E2E Transformer",
        "docId": "671",
        "release": "R25-11",
        "kind": "SWS",
    },
    {
        "id": "crc-lib",
        "file": "AUTOSAR_CP_SWS_CRCLibrary.pdf",
        "title": "Specification of CRC Routines",
        "docId": "16",
        "release": "R25-11",
        "kind": "SWS",
    },
]

REQ_PATTERN = re.compile(r"\[((?:SWS|PRS|RS)_[A-Za-z0-9_]+)\]")
SRS_PATTERN = re.compile(r"\[(SRS_[A-Za-z0-9_]+)\]")


def clean_page_text(txt: str) -> str:
    lines = [line.rstrip() for line in txt.replace("\r\n", "\n").split("\n")]
    return "\n".join(lines).strip()


def extract_req_blocks(pages_text: list[str]) -> list[dict]:
    """Extract every SWS/PRS/RS requirement header/context with its page number."""
    items = []
    seen = set()
    block_re = re.compile(
        r"\[((?:SWS|PRS|RS)_[A-Za-z0-9_]+)\]\s*([^\n⌈]*)",
        re.MULTILINE,
    )
    for idx, text in enumerate(pages_text):
        page_num = idx + 1
        for m in block_re.finditer(text):
            req_id = m.group(1)
            if req_id in seen:
                continue
            after = text[m.end(): m.end() + 450]
            if "⌈" in after or "Upstream requirements" in after or len(m.group(2).strip()) > 6:
                seen.add(req_id)
                snippet = (m.group(0) + after).split("⌋")[0]
                snippet = re.sub(r"\n{3,}", "\n\n", snippet).strip()
                items.append({
                    "id": req_id,
                    "title": m.group(2).strip().rstrip("⌈").strip(),
                    "page": page_num,
                    "excerpt": snippet[:900],
                })
    return items


def main():
    os.makedirs(PUBLIC_SPECS_DIR, exist_ok=True)
    os.makedirs(AUDIT_OUT_DIR, exist_ok=True)

    manifest = []
    for meta in DOCS:
        pdf_path = os.path.join(SOURCE_DIR, meta["file"])
        doc = fitz.open(pdf_path)
        pages = [clean_page_text(p.get_text("text")) for p in doc]
        toc = [
            {"level": lvl, "title": title.strip(), "page": pg}
            for lvl, title, pg in doc.get_toc()
        ]
        sws_items = extract_req_blocks(pages)
        all_sws = sorted(set(REQ_PATTERN.findall("\n".join(pages))))
        all_srs = sorted(set(SRS_PATTERN.findall("\n".join(pages))))

        # Detect Document ID & Release from first page if available
        p1 = pages[0] if pages else ""
        doc_id_m = re.search(r"Document Identification No\s+(\d+)", p1)
        rel_m = re.search(r"Part of Standard Release\s+(R\d+-\d+)", p1)
        actual_doc_id = doc_id_m.group(1) if doc_id_m else meta["docId"]
        actual_rel = rel_m.group(1) if rel_m else meta["release"]

        payload = {
            "id": meta["id"],
            "file": meta["file"],
            "title": meta["title"],
            "docId": actual_doc_id,
            "release": actual_rel,
            "kind": meta["kind"],
            "pageCount": len(pages),
            "toc": toc,
            "swsItems": sws_items,
            "allSwsIds": all_sws,
            "allSrsIds": all_srs,
            "pages": pages,
        }
        out_path = os.path.join(PUBLIC_SPECS_DIR, f"{meta['id']}.json")
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False)

        manifest.append({
            "id": meta["id"],
            "file": meta["file"],
            "title": meta["title"],
            "docId": actual_doc_id,
            "release": actual_rel,
            "kind": meta["kind"],
            "pageCount": len(pages),
            "tocCount": len(toc),
            "swsCount": len(all_sws),
            "swsDefinedCount": len(sws_items),
            "srsCount": len(all_srs),
        })

        audit_path = os.path.join(AUDIT_OUT_DIR, f"{meta['id']}_audit.txt")
        with open(audit_path, "w", encoding="utf-8") as af:
            af.write(f"=== {meta['file']} (DocID {actual_doc_id}, {actual_rel}, {len(pages)} pages) ===\n")
            af.write(f"Unique Req IDs: {len(all_sws)} | Defined blocks: {len(sws_items)}\n\n")
            for t in toc:
                af.write(f"L{t['level']} p.{t['page']}: {t['title']}\n")

        print(
            f"Extracted {meta['id']}: DocID={actual_doc_id}, {actual_rel}, {len(pages)} pages, "
            f"{len(toc)} TOC, {len(all_sws)} Req IDs ({os.path.getsize(out_path) // 1024} KB)"
        )

    with open(os.path.join(PUBLIC_SPECS_DIR, "manifest.json"), "w", encoding="utf-8") as mf:
        json.dump(manifest, mf, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
