"""Generate 3 realistic sample NDA versions (PDF & DOCX) for testing AXIS AI Document Compare."""
from pathlib import Path
import fitz  # PyMuPDF
from docx import Document

SAMPLES_DIR = Path(__file__).resolve().parent

VERSIONS = {
    "NDA_v1": {
        "title": "Non-Disclosure Agreement (NDA) — Version 1.0",
        "pages": [
            [
                ("heading", "Non-Disclosure Agreement (NDA)"),
                ("heading", "1. Purpose"),
                ("body", "This Agreement is entered into on January 15, 2026 between Acme Corp and Beta Technologies to protect the confidential information shared between the Parties."),
                ("heading", "2. Term"),
                ("body", "This Agreement shall remain in effect for a period of two (2) years from the date of signing."),
                ("heading", "3. Confidentiality"),
                ("body", "The Receiving Party shall not disclose the confidential information to any third party."),
                ("body", "The Receiving Party shall not use the confidential information for any marketing purposes."),
            ],
            [
                ("heading", "4. Financial Terms"),
                ("body", "Any breach of this Agreement may result in liquidated damages up to USD 25,000 per incident."),
                ("heading", "5. Governing Law"),
                ("body", "This Agreement shall be governed by the laws of the State of California."),
            ],
        ],
    },
    "NDA_v2": {
        "title": "Non-Disclosure Agreement (NDA) — Version 2.0",
        "pages": [
            [
                ("heading", "Non-Disclosure Agreement (NDA)"),
                ("heading", "1. Purpose"),
                ("body", "This Agreement is entered into on February 10, 2026 between Acme Corp and Beta Technologies to protect the confidential information shared between the Parties."),
                ("heading", "2. Term"),
                ("body", "This Agreement shall remain in effect for a period of three (3) years from the date of signing."),
                ("heading", "3. Confidentiality"),
                ("body", "The Receiving Party shall not disclose the confidential information to any third party."),
                ("body", "The Receiving Party shall implement reasonable data protection measures."),
            ],
            [
                ("heading", "4. Financial Terms"),
                ("body", "Any breach of this Agreement may result in liquidated damages up to USD 50,000 per incident."),
                ("heading", "5. Governing Law"),
                ("body", "This Agreement shall be governed by the laws of the State of California."),
            ],
        ],
    },
    "NDA_v3": {
        "title": "Non-Disclosure Agreement (NDA) — Version 3.0",
        "pages": [
            [
                ("heading", "Non-Disclosure Agreement (NDA)"),
                ("heading", "1. Purpose"),
                ("body", "This Agreement is entered into on February 10, 2026 between Acme Corp and Beta Technologies to protect the confidential information shared between the Parties."),
                ("heading", "2. Term"),
                ("body", "This Agreement shall remain in effect for a period of three (3) years and may be renewed upon mutual agreement."),
                ("heading", "3. Confidentiality"),
                ("body", "The Receiving Party shall not disclose the confidential information to any third party."),
                ("body", "The Receiving Party shall implement industry-standard security measures."),
            ],
            [
                ("heading", "4. Financial Terms"),
                ("body", "Any breach of this Agreement may result in liquidated damages up to USD 50,000 per incident."),
                ("heading", "5. Audit Rights"),
                ("body", "The Disclosing Party may conduct an annual security compliance audit upon 15 days written notice."),
                ("heading", "6. Governing Law"),
                ("body", "This Agreement shall be governed by the laws of the State of Delaware."),
            ],
        ],
    },
}


def build_pdf(name: str, spec: dict) -> None:
    doc = fitz.open()
    for page_items in spec["pages"]:
        page = doc.new_page(width=595, height=842)
        y = 64
        for kind, text in page_items:
            if kind == "heading":
                font_size = 15 if text.startswith("Non-Disclosure") else 12
                rect = fitz.Rect(54, y, 541, y + 36)
                page.insert_textbox(rect, text, fontsize=font_size, fontname="helv", color=(0.07, 0.1, 0.15))
                y += 28
            else:
                rect = fitz.Rect(54, y, 541, y + 90)
                page.insert_textbox(rect, text, fontsize=10.5, fontname="helv", color=(0.15, 0.18, 0.22))
                y += 46
    out = SAMPLES_DIR / f"{name}.pdf"
    doc.save(str(out))
    doc.close()
    print(f"Created {out}")


def build_docx(name: str, spec: dict) -> None:
    doc = Document()
    for page_items in spec["pages"]:
        for kind, text in page_items:
            if kind == "heading":
                level = 1 if text.startswith("Non-Disclosure") else 2
                doc.add_heading(text, level=level)
            else:
                doc.add_paragraph(text)
    out = SAMPLES_DIR / f"{name}.docx"
    doc.save(str(out))
    print(f"Created {out}")


if __name__ == "__main__":
    for name, spec in VERSIONS.items():
        build_pdf(name, spec)
        build_docx(name, spec)
