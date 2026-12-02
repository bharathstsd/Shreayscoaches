"""Excel import of clubs, Club Owner logins and coaches — shared by the Super Admin
upload page (/api/import) and the `import_clubs` server command.

Sheets (template: deploy/club-import-template.xlsx):
  Clubs   — Club name, City, Address, Pincode, Owner name, Owner mobile, Owner Herbalife ID,
            Upline / sponsor name, Upline / sponsor mobile, Upline / sponsor Herbalife ID
  Coaches — Club name, Coach name, Coach mobile, Coach Herbalife ID,
            Upline / sponsor name, Upline / sponsor mobile, Upline / sponsor Herbalife ID
Either sheet may be left empty, but not both. Nothing is created unless every row is valid."""
import re
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from .models import AuditLog, Club, Coach, User

MOBILE = re.compile(r"^[6-9]\d{9}$")
UPLINE = ["upline name", "upline mobile", "upline herbalife id"]
CLUB_COLS = ["club name", "city", "address", "pincode", "owner name", "owner mobile", "owner herbalife id"] + UPLINE
COACH_COLS = ["club name", "coach name", "coach mobile", "coach herbalife id"] + UPLINE
REQUIRED_CLUB = ["club name", "owner name", "owner mobile", "owner herbalife id"] + UPLINE
REQUIRED_COACH = ["club name", "coach name", "coach mobile", "coach herbalife id"] + UPLINE


class ImportError_(Exception):
    """The file itself can't be read (wrong format or columns)."""


def _cell(v):
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return re.sub(r"\s+", " ", str(v)).strip()


def _mobile(v):
    m = re.sub(r"\D", "", _cell(v))
    if len(m) == 12 and m.startswith("91"):
        m = m[2:]
    return m


def _find_sheet(wb, name):
    """Sheet names are matched ignoring case and spaces ("coaches ", "COACHES" all work)."""
    for n in wb.sheetnames:
        if n.strip().lower() == name.lower():
            return wb[n]
    return None


def _norm_header(h):
    h = _cell(h).lower().replace("*", "")
    h = re.sub(r"\(.*?\)", "", h)
    h = h.replace("/ sponsor ", "").replace("/sponsor ", "").replace("sponsor ", "upline ").replace("supervisor ", "upline ")
    h = re.sub(r"\b(no\.?|number|num)$", "", h.strip())
    h = h.replace("herbalife id", "herbalife id").replace("hl id", "herbalife id").replace("phone", "mobile")
    return re.sub(r"\s+", " ", h).strip()


def _sheet(wb, name, cols):
    ws = _find_sheet(wb, name)
    if ws is None:
        return []
    rows = [r for r in ws.iter_rows(values_only=True)]
    while rows and not any(_cell(v) for v in rows[0]):
        rows.pop(0)                                   # skip blank lines above the header
    if not rows:
        return []
    header = [_norm_header(h) for h in rows[0]]
    missing = [c for c in cols if c not in header]
    if missing:
        raise ImportError_(f'Sheet "{name}" is missing columns: {", ".join(missing)}. Download the latest template.')
    idx = {c: header.index(c) for c in cols}
    out = []
    for n, r in enumerate(rows[1:], start=2):
        rec = {c: _cell(r[idx[c]]) if idx[c] < len(r) else "" for c in cols}
        if rec["club name"].lower().startswith("example"):
            continue
        if not any(v for k, v in rec.items() if k != "club name"):
            continue          # only the club name filled in (e.g. a pre-listed coaches sheet) = an empty row
        rec["_row"] = n
        out.append(rec)
    return out


def _person(errors, where, who, mob, hid, name=""):
    from .helpers import _name_problem
    if name and (why := _name_problem(name)):
        errors.append(f'{where}: {who} name "{name}" {why}.')
    if mob and not MOBILE.match(mob):
        errors.append(f"{where}: {who} mobile {mob} isn't a 10-digit number starting 6–9.")
    if hid and not re.match(r"^(?=.*\d)[A-Za-z0-9-]{4,20}$", hid):
        errors.append(f'{where}: {who} Herbalife ID "{hid}" should be 4 to 20 letters and numbers.')


def open_workbook(fileobj):
    from openpyxl import load_workbook
    try:
        return load_workbook(fileobj, data_only=True, read_only=True)
    except Exception:
        raise ImportError_("This isn't an .xlsx Excel file. In Excel use File → Save As → Excel Workbook (.xlsx), then upload again.")


def check(wb):
    """Read and validate. Returns (plan, errors, summary)."""
    clubs = _sheet(wb, "Clubs", CLUB_COLS)
    coaches = _sheet(wb, "Coaches", COACH_COLS)
    if _find_sheet(wb, "Clubs") is None and _find_sheet(wb, "Coaches") is None:
        raise ImportError_('The file needs a sheet named "Clubs" and/or "Coaches". Download the template.')
    errors, club_plan, skipped = [], [], []
    seen_user, seen_mobile, names = set(), set(), set()
    for r in clubs:
        where = f'Clubs row {r["_row"]}'
        empty = [c for c in REQUIRED_CLUB if not r[c]]
        if empty:
            errors.append(f"{where}: fill in {', '.join(empty)}.")
            continue
        name = r["club name"]
        if name.lower() in names:
            errors.append(f'{where}: "{name}" appears twice.')
        names.add(name.lower())
        existing = Club.objects.filter(name__iexact=name).first()
        if existing and (existing.admin_owner_id or User.objects.filter(club=existing, role="OWNER", is_active=True).exists()):
            skipped.append({"club": existing.name, "owner": r["owner name"]})   # already set up in the app: leave it as it is
            continue
        om, um = _mobile(r["owner mobile"]), _mobile(r["upline mobile"])
        _person(errors, where, "Owner", om, r["owner herbalife id"], r["owner name"])
        _person(errors, where, "Upline", um, r["upline herbalife id"], r["upline name"])
        uname = re.sub(r"[^a-z0-9-]", "", r["owner herbalife id"].lower())
        if uname in seen_user or User.objects.filter(username__iexact=uname).exists():
            errors.append(f'{where}: Herbalife ID {r["owner herbalife id"]} already has a login.')
        if om in seen_mobile or User.objects.filter(mobile=om).exists():
            errors.append(f"{where}: mobile {om} is already used by another login.")
        if existing and not existing.is_active:
            errors.append(f"{where}: {name} is disabled. Enable it first.")
        seen_user.add(uname)
        seen_mobile.add(om)
        first, _, last = r["owner name"].partition(" ")
        club_plan.append({"row": r, "existing_id": existing.id if existing else None, "username": uname, "mobile": om, "first": first, "last": last,
                          "upline": {"upline_name": r["upline name"], "upline_mobile": um, "upline_herbalife_id": r["upline herbalife id"]}})
    coach_plan, seen_coach = [], set()
    for r in coaches:
        where = f'Coaches row {r["_row"]}'
        empty = [c for c in REQUIRED_COACH if not r[c]]
        if empty:
            errors.append(f"{where}: fill in {', '.join(empty)}.")
            continue
        club = Club.objects.filter(name__iexact=r["club name"]).first()
        if r["club name"].lower() not in names and not club:
            errors.append(f'{where}: club "{r["club name"]}" isn\'t in the Clubs sheet or the app.')
        elif club and not club.is_active:
            errors.append(f'{where}: {club.name} is disabled. Enable it first.')
        cm, um = _mobile(r["coach mobile"]), _mobile(r["upline mobile"])
        _person(errors, where, "Coach", cm, r["coach herbalife id"], r["coach name"])
        _person(errors, where, "Upline", um, r["upline herbalife id"], r["upline name"])
        key = (r["club name"].lower(), cm)
        dup = key in seen_coach or (club and Coach.objects.filter(club=club, mobile=cm).exists())
        seen_coach.add(key)
        coach_plan.append({**r, "mobile": cm, "skip": bool(dup),
                           "upline": {"upline_name": r["upline name"], "upline_mobile": um, "upline_herbalife_id": r["upline herbalife id"]}})
    if not club_plan and not coaches and not skipped:
        errors.append("The sheets are empty. Fill in at least one club or coach (example rows are ignored).")
    summary = {"clubs_skipped": len(skipped), "skipped_rows": skipped, "clubs": len(club_plan), "new_clubs": sum(1 for p in club_plan if not p["existing_id"]), "owners": len(club_plan),
               "coaches": sum(1 for c in coach_plan if not c["skip"]), "coaches_skipped": sum(1 for c in coach_plan if c["skip"]),
               "rows": [{"club": p["row"]["club name"], "owner": p["row"]["owner name"], "mobile": p["mobile"], "herbalife_id": p["row"]["owner herbalife id"],
                         "upline": p["row"]["upline name"], "new_club": not p["existing_id"]} for p in club_plan],
               "coach_rows": [{"club": c["club name"], "coach": c["coach name"], "mobile": c["mobile"], "upline": c["upline name"], "skip": c["skip"]} for c in coach_plan]}
    return {"clubs": club_plan, "coaches": coach_plan}, errors, summary


def create(plan, expires_hours=72, actor=None):
    """Create everything in one transaction. Returns the new logins (with one-time passwords)."""
    from .views import temp_password
    expires = timezone.now() + timedelta(hours=expires_hours)
    exp_txt = timezone.localtime(expires).strftime("%d %b %Y, %I:%M %p")
    logins, club_by_name = [], {}
    with transaction.atomic():
        for p in plan["clubs"]:
            r = p["row"]
            club = Club.objects.get(pk=p["existing_id"]) if p["existing_id"] else Club.objects.create(
                name=r["club name"], city=r["city"], address=r["address"], pincode=r["pincode"][:10], owner_name=r["owner name"], owner_mobile=p["mobile"])
            club_by_name[club.name.lower()] = club
            if not p["existing_id"]:
                AuditLog.objects.create(actor=actor, action="import_create", entity="club", entity_id=str(club.pk), club=club)
            pw = temp_password()
            u = User(username=p["username"], first_name=p["first"], last_name=p["last"], role="OWNER", club=club, mobile=p["mobile"],
                     herbalife_id=r["owner herbalife id"], must_change_password=True, temp_password_expires=expires, **p["upline"])
            u.set_password(pw)
            u.save()
            AuditLog.objects.create(actor=actor, action="import_create", entity="user", entity_id=str(u.pk), club=club)
            msg = (f"Hello {r['owner name']},\nYour Club Owner login for the Shreyas Wellness World Coupon System ({club.name}):\n"
                   f"Username: {p['username']} (or your mobile {p['mobile']})\nTemporary Password: {pw}\n"
                   f"Please log in and set your own password. This password expires on {exp_txt}.")
            logins.append({"club": club.name, "name": r["owner name"], "mobile": p["mobile"], "username": p["username"], "password": pw, "message": msg})
        made = 0
        for c in plan["coaches"]:
            if c["skip"]:
                continue
            club = club_by_name.get(c["club name"].lower()) or Club.objects.get(name__iexact=c["club name"])
            coach = Coach.objects.create(club=club, name=c["coach name"], mobile=c["mobile"], herbalife_id=c["coach herbalife id"], created_by=actor, **c["upline"])
            AuditLog.objects.create(actor=actor, action="import_create", entity="coach", entity_id=str(coach.pk), club=club)
            made += 1
        from .helpers import sync_head_coach
        for club in set(club_by_name.values()) | {Club.objects.get(name__iexact=c["club name"]) for c in plan["coaches"] if not c["skip"]}:
            sync_head_coach(club)          # each Owner becomes the club's Head coach
    return {"logins": logins, "coaches_created": made, "expires": expires.isoformat(), "expires_hours": expires_hours}


def template_bytes(include_clubs=True):
    """Build the import template. The Coaches sheet's club column offers the clubs already in the app."""
    import io
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.worksheet.datavalidation import DataValidation

    wb = Workbook()
    head = PatternFill("solid", fgColor="0F3B32")
    ex = Font(italic=True, color="7A7A7A")
    ins = wb.active
    ins.title = "Instructions"
    for line in ["How to fill this file", "",
                 "Clubs sheet: one row per NEW club with its Club Owner and the Owner's upline / sponsor. Leave it empty if you are only adding coaches.",
                 "Coaches sheet: wellness coaches with each coach's upline / sponsor. The club must already be in the app or in the Clubs sheet.",
                 "  In the Coaches sheet, pick the club from the dropdown in column A so the name matches exactly.",
                 "Every person needs: name, 10-digit mobile and Herbalife ID. Every upline / sponsor needs the same three.",
                 "Rows starting with \"Example\" are ignored. Don't rename the sheets or the header row.",
                 "Save as Excel Workbook (.xlsx), then in the app: Import from Excel -> Check file -> Create."]:
        ins.append([line])
    ins["A1"].font = Font(bold=True, size=14)
    ins.column_dimensions["A"].width = 120

    def sheet(title, cols, example, widths):
        ws = wb.create_sheet(title)
        ws.append(cols)
        ws.append(example)
        for c in ws[1]:
            c.font, c.fill, c.alignment = Font(bold=True, color="FFFFFF"), head, Alignment(wrap_text=True, vertical="center")
        for c in ws[2]:
            c.font = ex
        for i, w in enumerate(widths):
            letter = chr(65 + i)
            ws.column_dimensions[letter].width = w
            for r in range(2, 502):
                ws[f"{letter}{r}"].number_format = "@"      # keep mobiles and IDs as text
        ws.freeze_panes = "A2"
        ws.row_dimensions[1].height = 32
        return ws

    sheet("Clubs", ["Club name", "City", "Address", "Pincode", "Owner name", "Owner mobile", "Owner Herbalife ID",
                    "Upline / sponsor name", "Upline / sponsor mobile", "Upline / sponsor Herbalife ID"],
          ["Example — Shreyas Wellness World", "Kadapa", "Cooperative Colony", "516001", "Prasanthi Reddy", "9885529795", "W0000001",
           "Giri Babu M S", "9676011011", "W1578045"], [30, 14, 24, 10, 22, 15, 18, 22, 18, 22])
    co = sheet("Coaches", ["Club name", "Coach name", "Coach mobile", "Coach Herbalife ID",
                           "Upline / sponsor name", "Upline / sponsor mobile", "Upline / sponsor Herbalife ID"],
               ["Example — Shreyas Wellness World", "Lakshmi", "9030045678", "W0000002", "Prasanthi Reddy", "9885529795", "W0000001"],
               [32, 22, 15, 18, 22, 18, 22])
    names = list(Club.objects.filter(is_active=True).order_by("name").values_list("name", flat=True)) if include_clubs else []
    if names:
        lst = wb.create_sheet("Club list")
        lst.append(["Clubs in the app (for the dropdown)"])
        for n in names:
            lst.append([n])
        lst.sheet_state = "hidden"
        dv = DataValidation(type="list", formula1=f"='Club list'!$A$2:$A${len(names) + 1}", allow_blank=True,
                            showErrorMessage=False)       # still allows typing a club from the Clubs sheet
        dv.prompt, dv.promptTitle, dv.showInputMessage = "Pick a club, or type a new club from the Clubs sheet.", "Club", True
        co.add_data_validation(dv)
        dv.add("A3:A500")
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()
