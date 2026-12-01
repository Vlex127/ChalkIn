#!/usr/bin/env python3
"""Generate presentation.pptx for ChalkIn — 5-chapter university project deck."""
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

# Brand palette
CHALK = RGBColor(0xF8, 0xF6, 0xF2)
INK = RGBColor(0x25, 0x23, 0x2B)
CORAL = RGBColor(0xFF, 0x72, 0x5E)
CORAL_DEEP = RGBColor(0xE0, 0x4E, 0x3A)
MUTED = RGBColor(0x5C, 0x59, 0x66)
LAVENDER = RGBColor(0xA7, 0x8B, 0xFA)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
PAPER = RGBColor(0xEF, 0xEB, 0xE4)

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]


def slide():
    s = prs.slides.add_slide(BLANK)
    # background
    s.background.fill.solid()
    s.background.fill.fore_color.rgb = CHALK
    return s


def box(s, x, y, w, h, fill=None):
    from pptx.enum.shapes import MSO_SHAPE
    sh = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    sh.fill.solid()
    sh.fill.fore_color.rgb = fill if fill else CHALK
    sh.line.fill.background()
    sh.shadow.inherit = False
    return sh


def text(s, x, y, w, h, runs, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, wrap=True):
    """runs: list of paragraphs; each paragraph is list of (text, size, bold, color)."""
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = wrap
    tf.vertical_anchor = anchor
    for i, para in enumerate(runs):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.space_after = Pt(6)
        for t, size, bold, color in para:
            r = p.add_run()
            r.text = t
            r.font.size = Pt(size)
            r.font.bold = bold
            r.font.color.rgb = color
            r.font.name = "Calibri"
    return tb


def header(s, chapter, title):
    box(s, 0, 0, 13.333, 0.18, CORAL)
    text(s, 0.7, 0.45, 11.9, 0.4, [[(chapter.upper(), 13, True, CORAL)]])
    text(s, 0.7, 0.85, 11.9, 0.9, [[(title, 34, True, INK)]])
    box(s, 0.7, 1.75, 1.4, 0.06, CORAL)


def bullets(s, x, y, w, items, size=17):
    paras = []
    for head, body in items:
        para = [(head, size, True, INK)]
        if body:
            para.append(("  " + body, size, False, MUTED))
        paras.append(para)
    text(s, x, y, w, 5.2, paras)


# ---------------------------------------------------------------- title
s = slide()
box(s, 0, 0, 13.333, 7.5, INK)
box(s, 0, 5.9, 13.333, 0.06, CORAL)
text(s, 0.9, 2.0, 11.5, 1.2, [[("CHALKIN", 60, True, CHALK)]])
text(s, 0.9, 3.1, 11.5, 0.8, [[("Offline-First Attendance for Nigerian Universities", 24, False, RGBColor(0xD8, 0xD4, 0xDC))]])
text(s, 0.9, 4.2, 11.5, 1.4, [
    [("A Progressive Project Presentation", 16, False, RGBColor(0xB9, 0xB5, 0xC0))],
    [("Department of Computer Science  ·  2026/2027 Academic Session", 14, False, RGBColor(0xB9, 0xB5, 0xC0))],
])
text(s, 0.9, 6.1, 11.5, 0.6, [[("Signed device check-ins  ·  No internet required  ·  Verifiable records", 13, True, CORAL)]])

# ------------------------------------------------------- ch1 introduction
s = slide()
header(s, "Chapter 1", "Introduction and Problem Statement")
bullets(s, 0.7, 2.0, 5.9, [
    ("The problem", "Manual attendance registers are slow, easy to forge, and impossible to audit. Students sign friends' names; lecturers lose 5–10 minutes of every class."),
    ("Why existing apps fail on campus", "Cloud attendance apps need continuous internet. Nigerian campuses often have no Wi-Fi in lecture halls, patchy 2G/3G, and expensive data — so check-ins silently fail or never sync."),
    ("The ChalkIn idea", "Attendance must work fully offline on the student's phone and the lecturer's phone, then reconcile securely when a connection returns."),
])
box(s, 7.0, 2.0, 5.6, 4.6, PAPER)
text(s, 7.3, 2.3, 5.0, 4.0, [
    [("Project objectives", 18, True, INK)],
    [("", 6, False, INK)],
    [("•", 15, True, CORAL), (" Offline check-in with a 6-digit session code", 15, False, INK)],
    [("•", 15, True, CORAL), (" Cryptographically signed records (ECDSA P-256)", 15, False, INK)],
    [("•", 15, True, CORAL), (" Automatic queued sync when online returns", 15, False, INK)],
    [("•", 15, True, CORAL), (" Location and time-window verification", 15, False, INK)],
    [("•", 15, True, CORAL), (" Role-based dashboards for students, lecturers, admins", 15, False, INK)],
    [("•", 15, True, CORAL), (" Installable PWA — no app-store friction", 15, False, INK)],
])

# ------------------------------------------------------- ch2 design
s = slide()
header(s, "Chapter 2", "System Design and Architecture")
bullets(s, 0.7, 2.0, 5.9, [
    ("Client (PWA)", "Next.js 15 + React 19. Installable, works offline. Records are written to IndexedDB first — the UI never waits for the network."),
    ("Sync engine", "Batches of 20 signed items POST to /api/sync. Exponential backoff (30s → 10m), Background Sync API on Android, visibility/online triggers on iOS."),
    ("Server", "Next.js API route verifies the Supabase bearer token, the device signature, and rate limit, then calls security-definer RPCs with the service role."),
    ("Database", "Supabase Postgres with Row Level Security on every table. Clients cannot write attendance directly — only through verified ingest functions."),
])
box(s, 7.0, 2.0, 5.6, 4.6, INK)
text(s, 7.3, 2.3, 5.0, 4.0, [
    [("Trust model", 18, True, CHALK)],
    [("", 6, False, CHALK)],
    [("•", 15, True, CORAL), (" Non-extractable ECDSA P-256 key per phone; only the public JWK reaches the server", 15, False, CHALK)],
    [("•", 15, True, CORAL), (" One active device per account; rebind needs approval", 15, False, CHALK)],
    [("•", 15, True, CORAL), (" Canonical signed payloads prevent replay across record types", 15, False, CHALK)],
    [("•", 15, True, CORAL), (" User/device identity comes from the token, never the request body", 15, False, CHALK)],
    [("•", 15, True, CORAL), (" Rate limit: 60 sync requests/min per user", 15, False, CHALK)],
])

# ------------------------------------------------------- ch3 how it works
s = slide()
header(s, "Chapter 3", "How It Works")
steps = [
    ("1", "Lecturer opens a session", "Six-digit code, 5-minute window, optional +5 min extension. Stored locally and signed on close."),
    ("2", "Student checks in", "Enters the code on a keypad; fresh GPS fix captured. Signed and queued in IndexedDB — works with zero signal."),
    ("3", "Records sync", "When connectivity returns, queued items upload in batches and the server verifies each one."),
    ("4", "Verification rules", "Matching code + time window, class-list membership, 48-hour freshness, duplicate rejection, distance flag beyond ~150 m + accuracy."),
    ("5", "Review & reporting", "Lecturers verify or reject flagged check-ins; admins see department-wide attendance and export CSV."),
]
y = 2.0
for num, head, body in steps:
    box(s, 0.7, y, 0.62, 0.62, CORAL)
    text(s, 0.7, y + 0.09, 0.62, 0.5, [[(num, 22, True, WHITE)]], align=PP_ALIGN.CENTER)
    text(s, 1.55, y - 0.05, 11.0, 0.9, [
        [(head + "   ", 17, True, INK), (body, 15, False, MUTED)],
    ])
    y += 1.02

# ------------------------------------------------------- ch4 problems fixed
s = slide()
header(s, "Chapter 4", "Problems ChalkIn Fixes")
bullets(s, 0.7, 2.0, 5.9, [
    ("Proxy attendance", "Friend-signing dies because check-in requires the student's own bound phone, a live session code, and (optionally) proximity to class."),
    ("No connectivity", "Full offline operation: check-ins and session capture never need a network. Sync is automatic and idempotent — the client-generated UUID is the idempotency key."),
    ("Forged or replayed records", "Every record is ECDSA-signed by a non-exportable device key over a canonical payload. The server verifies signatures before ingest; replaying a signature for a different record type fails by design."),
    ("Opaque attendance data", "Flagged submissions carry explicit reasons (distance, clock skew, missing GPS) that lecturers can verify or reject — no silent data loss."),
])
box(s, 7.0, 2.0, 5.6, 4.6, PAPER)
text(s, 7.3, 2.3, 5.0, 4.0, [
    [("Evidence — live test (10/10 passed)", 18, True, INK)],
    [("", 6, False, INK)],
    [("•", 15, True, CORAL), (" Lecturer session synced via signed /api/sync", 15, False, INK)],
    [("•", 15, True, CORAL), (" Check-in ~10 m from class → VERIFIED", 15, False, INK)],
    [("•", 15, True, CORAL), (" Check-in ~15.7 km away → FLAGGED", 15, False, INK)],
    [("    \"Location about 15771 m from class\"", 13, False, MUTED)],
    [("•", 15, True, CORAL), (" Wrong code → stays PENDING (no matching session)", 15, False, INK)],
    [("•", 15, True, CORAL), (" Rate limit, RLS, and audit trail enforced server-side", 15, False, INK)],
])

# ------------------------------------------------------- ch5 limitations
s = slide()
header(s, "Chapter 5", "Limitations and Future Work")
bullets(s, 0.7, 2.0, 5.9, [
    ("Honest limitations", "Matric-number squatting is possible (anyone can claim a roster number); phone clock drift can miss the session window; iOS lacks Background Sync so it relies on app-open triggers; coverage is still thin outside pure modules."),
    ("Pilot risks", "Session codes are time-boxed but a determined student inside the room could still share a code — mitigations include device binding, location flagging, and lecturer review of flagged records."),
    ("Future work", "Matric PIN verification at signup, lecturer-facing rebind approvals, richer sync-engine tests, USSD/SMS fallback for feature phones, and pg_cron scheduling for the pending-record sweep."),
])
box(s, 7.0, 2.0, 5.6, 4.6, INK)
text(s, 7.3, 2.3, 5.0, 4.0, [
    [("Conclusion", 18, True, CHALK)],
    [("", 6, False, CHALK)],
    [("ChalkIn demonstrates that attendance can be both", 15, False, CHALK)],
    [("tamper-resistant AND fully offline-first.", 15, False, CHALK)],
    [("", 10, False, CHALK)],
    [("By separating trust — the phone signs, the server", 15, False, CHALK)],
    [("verifies — ChalkIn turns a paper register into an", 15, False, CHALK)],
    [("auditable, cryptographically-backed record without", 15, False, CHALK)],
    [("ever needing the classroom to have internet.", 15, False, CHALK)],
])

# ------------------------------------------------------- references
s = slide()
header(s, "References", "Sources and Stack")
text(s, 0.7, 2.1, 11.9, 4.6, [
    [("Project documentation", 18, True, INK)],
    [("•", 14, True, CORAL), (" feature.md — complete feature and gap inventory", 15, False, INK)],
    [("•", 14, True, CORAL), (" docs/architecture.md — system design and trust model", 15, False, INK)],
    [("•", 14, True, CORAL), (" supabase/migrations/ — schema, RLS, and verification logic", 15, False, INK)],
    [("", 10, False, INK)],
    [("Technology", 18, True, INK)],
    [("•", 14, True, CORAL), (" Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS", 15, False, INK)],
    [("•", 14, True, CORAL), (" Supabase — Postgres, Auth, Row Level Security", 15, False, INK)],
    [("•", 14, True, CORAL), (" IndexedDB (idb), Service Worker + Background Sync API", 15, False, INK)],
    [("•", 14, True, CORAL), (" Web Crypto API — ECDSA P-256 device signatures", 15, False, INK)],
    [("•", 14, True, CORAL), (" Vitest — unit tests for signing, codes, and CSV parsing", 15, False, INK)],
])

prs.save("/home/kali/Documents/ChalkIn/presentation.pptx")
print("saved presentation.pptx")
