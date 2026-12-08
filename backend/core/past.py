"""Past records: correct the dates of Day 1 / Day 2 / trial days, and bring in coupons that were given out
(and used) before the app. Club Owner and Super Admin only. Dates can't be in the future."""
import re
from datetime import date, datetime, time, timedelta

from django.db import transaction
from django.db.models import Exists, OuterRef, Q
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from .auth import NotSupervisor


class OwnerOrAdmin(NotSupervisor):
    message = "Past records can be entered by the Club Owner or the Super Admin."
from .helpers import Rule, audit, clean_mobile, coach_for, d, person_name, scoped, text, write_club
from .models import CouponIssue, CouponUnit, Customer, CvcMembership, Redemption, ReferralVisit, Trial, WeeklyResult

PURPOSES = {"TRIAL": "TRIAL", "3 DAYS TRIAL": "TRIAL", "3 DAY TRIAL": "TRIAL", "TRIAL COUPON": "TRIAL",
            "CVC": "CVC", "CVC MEMBERSHIP": "CVC", "WEEKLY": "WEEKLY", "WEEKLY RESULTS": "WEEKLY", "WEEKLY RESULT": "WEEKLY"}


# ------------------------------------------------------------------------------------------------ dates
def day_of(dt):
    return timezone.localtime(dt).date() if dt else None


def at(day):
    """A past date as a timestamp (10 am local), so reports count it on that day."""
    return timezone.make_aware(datetime.combine(day, time(10, 0)))


def parse_day(v, label, required=False):
    """dd/mm/yyyy, dd-mm-yyyy, dd.mm.yyyy, yyyy-mm-dd, or an Excel date. Never in the future."""
    if v in (None, ""):
        if required:
            raise Rule(f"Enter the {label}.")
        return None
    if isinstance(v, datetime):
        out = v.date()
    elif isinstance(v, date):
        out = v
    else:
        s = str(v).strip()
        out = None
        m = re.match(r"^(\d{4})-(\d{1,2})-(\d{1,2})", s)
        if m:
            y, mo, dd = map(int, m.groups())
        else:
            m = re.match(r"^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$", s)
            if not m:
                raise Rule(f"{label.capitalize()}: write the date like 25/11/2026.")
            dd, mo, y = map(int, m.groups())
            y += 2000 if y < 100 else 0
        try:
            out = date(y, mo, dd)
        except ValueError:
            raise Rule(f"{label.capitalize()}: {s} isn't a real date.")
    if out > timezone.localdate():
        raise Rule(f"{label.capitalize()} can't be in the future.")
    if out.year < 2015:
        raise Rule(f"{label.capitalize()} looks too old ({out:%d/%m/%Y}).")
    return out


def _visit(c):
    return ReferralVisit.objects.filter(visitor=c).select_related("issue__unit__batch", "issue__customer").first()


def _row(c):
    v = _visit(c)
    t = getattr(c, "trial", None) if hasattr(c, "trial") else None
    cvc = getattr(c, "cvc", None) if hasattr(c, "cvc") else None
    out = {"id": c.id, "name": c.name, "mobile": c.mobile, "joined": d(day_of(c.created_at)), "visit": None, "trial": None,
           "cvc_start": d(cvc.start_date) if cvc else None,
           "coupons_given": c.issues.count(),                                         # coupons this customer handed out
           "referred": ReferralVisit.objects.filter(issue__customer=c).count()}       # friends who came on them
    if v:
        reds = {r.day: r for r in v.redemptions.all() if not r.is_void}
        out["visit"] = {"id": v.id, "coupon": v.issue.unit.label() if v.issue_id else None, "complimentary": not v.issue_id,
                        "color": v.issue.unit.batch.color if v.issue_id else None,
                        "by": v.issue.customer.name if v.issue_id else None,
                        "issued": d(day_of(v.issue.created_at)) if v.issue_id else None,
                        "d1": d(day_of(reds[1].created_at)) if 1 in reds else None, "d2": d(day_of(reds[2].created_at)) if 2 in reds else None}
    if t:
        out["trial"] = {"id": t.id, "start": d(t.start_date), "d1": d(day_of(t.day1_at)) if t.day1 else None,
                        "d2": d(day_of(t.day2_at)) if t.day2 else None, "d3": d(day_of(t.day3_at)) if t.day3 else None,
                        "locked": bool(cvc)}
    return out


@api_view(["GET"])
@permission_classes([OwnerOrAdmin])
def dates_list(request):
    """Customers with their Day 1 / Day 2 and trial dates. ?q= name or mobile, ?show=all|visits|trials|missing, paged."""
    p = request.query_params
    qs = scoped(Customer.objects.filter(is_deleted=False).select_related("trial", "cvc"), request)
    qs = qs.annotate(has_visit=Exists(ReferralVisit.objects.filter(visitor=OuterRef("pk"))))
    q = (p.get("q") or "").strip()
    if q:
        qs = qs.filter(Q(name__icontains=q) | Q(mobile__contains=re.sub(r"\D", "", q) or q))
    show = p.get("show") or "all"
    if show == "visits":
        qs = qs.filter(has_visit=True)
    elif show == "coupon":           # came on someone's coupon
        qs = qs.filter(Exists(ReferralVisit.objects.filter(visitor=OuterRef("pk"), issue__isnull=False)))
    elif show == "referrers":        # brought at least one friend on their coupon
        qs = qs.filter(Exists(ReferralVisit.objects.filter(issue__customer=OuterRef("pk"))))
    elif show == "trials":
        qs = qs.filter(trial__isnull=False)
    elif show == "missing":          # a visit or trial with a day not filled in yet
        qs = qs.filter((Q(has_visit=True) & ~Exists(Redemption.objects.filter(visit__visitor=OuterRef("pk"), day=2, is_void=False)))
                       | Q(trial__isnull=False, trial__day3=False))
    qs = qs.order_by("-created_at", "name")
    total = qs.count()
    size = 25
    pages = max(1, -(-total // size))
    try:
        page = min(max(1, int(p.get("page") or 1)), pages)
    except ValueError:
        page = 1
    return Response({"total": total, "page": page, "pages": pages, "size": size,
                     "results": [_row(c) for c in qs[(page - 1) * size: page * size]]})


@api_view(["POST"])
@permission_classes([OwnerOrAdmin])
def customer_dates(request, pk):
    """Set or correct past dates. Send only the boxes that changed: joined, d1, d2, trial_start, t1, t2, t3 ("" clears)."""
    data = request.data
    with transaction.atomic():
        c = scoped(Customer.objects.select_for_update().filter(is_deleted=False), request).filter(pk=pk).first()
        if not c:
            raise Rule("That customer doesn't exist.")
        write_club(request, {"club": c.club_id})
        before = _row(c)
        get = lambda k, label: parse_day(data.get(k), label) if k in data else "keep"
        joined, d1, d2 = get("joined", "joined date"), get("d1", "Day 1 date"), get("d2", "Day 2 date")
        ts, t1, t2, t3 = get("trial_start", "trial start date"), get("t1", "trial Day 1"), get("t2", "trial Day 2"), get("t3", "trial Day 3")

        # ---- complimentary Day 1 / Day 2
        if d1 != "keep" or d2 != "keep":
            v = _visit(c)
            if not v:
                raise Rule(f"{c.name} has no complimentary visit. Add it with “Bring in old coupons” if they came with a coupon.")
            reds = {r.day: r for r in v.redemptions.select_for_update().filter(is_void=False)}
            cur1 = day_of(reds[1].created_at) if 1 in reds else None
            cur2 = day_of(reds[2].created_at) if 2 in reds else None
            n1 = cur1 if d1 == "keep" else d1
            n2 = cur2 if d2 == "keep" else d2
            if n2 and not n1:
                raise Rule("Day 2 needs a Day 1 date.")
            if n1 and n2 and n2 <= n1:
                raise Rule("Day 2 must be on a later date than Day 1.")
            if n1 and v.issue_id and n1 < day_of(v.issue.created_at):
                # past records: the friend came before the coupon's recorded date, so the coupon was given that day at the latest
                CouponIssue.objects.filter(pk=v.issue_id).update(created_at=at(n1))
            for n, new, cur in ((1, n1, cur1), (2, n2, cur2)):
                if new == cur:
                    continue
                if new is None:
                    r = reds[n]
                    r.is_void, r.void_reason, r.voided_by, r.voided_at = True, "Cleared on the Past dates page", request.user, timezone.now()
                    r.save()
                elif n in reds:
                    Redemption.objects.filter(pk=reds[n].pk).update(created_at=at(new))
                else:
                    Redemption.objects.create(visit=v, club=v.club, day=n, created_by=request.user, created_at=at(new))
            first = n1 or (day_of(v.issue.created_at) if v.issue_id else None)
            if first and day_of(v.created_at) > first:
                ReferralVisit.objects.filter(pk=v.pk).update(created_at=at(first))

        # ---- trial
        if any(x != "keep" for x in (ts, t1, t2, t3)):
            t = getattr(c, "trial", None) if hasattr(c, "trial") else None
            cvc = getattr(c, "cvc", None) if hasattr(c, "cvc") else None
            if not t:
                if ts in ("keep", None):
                    raise Rule("Enter the trial start date first.")
                if cvc:
                    raise Rule(f"{c.name} is already a CVC member.")
                t = Trial.objects.create(customer=c, club=c.club, start_date=ts, created_by=request.user, created_at=at(ts))
            cur = [day_of(t.day1_at) if t.day1 else None, day_of(t.day2_at) if t.day2 else None, day_of(t.day3_at) if t.day3 else None]
            new = [cur[i] if x == "keep" else x for i, x in enumerate((t1, t2, t3))]
            start = t.start_date if ts == "keep" else ts
            if start is None:
                raise Rule("The trial start date can't be empty.")
            for i in (1, 2):
                if new[i] and not new[i - 1]:
                    raise Rule(f"Trial Day {i + 1} needs Day {i} first.")
            got = [x for x in new if x]
            if any(b <= a for a, b in zip(got, got[1:])):
                raise Rule("Each trial day must be on a later date than the one before.")
            if got and got[0] < start:
                raise Rule("Trial Day 1 can't be before the trial start date.")
            last_comp = Redemption.objects.filter(visit__visitor=c, is_void=False).order_by("-created_at").values_list("created_at", flat=True).first()
            if new[0] and last_comp and new[0] <= day_of(last_comp) and (t1 != "keep" or d1 != "keep" or d2 != "keep"):
                raise Rule(f"Trial Day 1 must be after the complimentary visit ({day_of(last_comp):%d/%m/%Y}).")
            if cvc and (not new[2] or new[2] > cvc.start_date):
                raise Rule(f"{c.name} became a CVC member on {cvc.start_date:%d/%m/%Y}, so trial Day 3 must stay on or before that date.")
            t.start_date = start
            for i, x in enumerate(new, 1):
                setattr(t, f"day{i}", bool(x))
                setattr(t, f"day{i}_at", at(x) if x else None)
            t.completed_at = at(new[2]) if new[2] else None
            t.updated_by = request.user
            t.save()
            if day_of(t.created_at) > start:
                Trial.objects.filter(pk=t.pk).update(created_at=at(start))

        # ---- joined: never after their first record
        firsts = [x for x in (_first_record(c),) if x]
        if joined not in ("keep", None):
            if firsts and joined > firsts[0]:
                raise Rule(f"Joined date can't be after their first visit or trial ({firsts[0]:%d/%m/%Y}).")
            Customer.objects.filter(pk=c.pk).update(created_at=at(joined))
        elif firsts and day_of(c.created_at) > firsts[0]:
            Customer.objects.filter(pk=c.pk).update(created_at=at(firsts[0]))
        c = Customer.objects.select_related("trial", "cvc").get(pk=c.pk)
        after = _row(c)
    audit(request, "past_dates", "customer", c, before=before, after=after, club=c.club)
    return Response({**after, "message": f"Dates saved for {c.name}."})


def _first_record(c):
    days = []
    v = ReferralVisit.objects.filter(visitor=c).first()
    if v:
        days += [day_of(r.created_at) for r in v.redemptions.filter(is_void=False)]
    t = Trial.objects.filter(customer=c).first()
    if t:
        days.append(t.start_date)
    days += [day_of(i.created_at) for i in c.issues.all()]
    return min(days) if days else None


# ------------------------------------------------------------------------------------------------ old coupons
def _person(request, club, name, mobile, on, who, coach=None):
    """An existing customer of this club or a new one, with their joined date moved back if needed.
    Family members can share a mobile, so a person is found by mobile + name."""
    try:
        m = clean_mobile(mobile)
    except Rule as e:
        raise Rule(f"{who} mobile: {str(e.detail).rstrip('.')}." if str(mobile or "").strip() else f"Enter the {who.lower()} mobile.")
    on_number = Customer.objects.select_for_update().filter(club=club, mobile=m, is_deleted=False)
    if str(name or "").strip():
        nm = person_name({"n": name}, "n", label=f"{who} name")
        c = on_number.filter(name__iexact=nm).first()
    else:                                   # no name given: fine only if one person uses this number
        found = list(on_number[:2])
        if len(found) > 1:
            raise Rule(f"More than one customer uses mobile {m}. Enter the {who.lower()} name too.")
        c = found[0] if found else None
        nm = None
    if not c:
        elsewhere = Customer.objects.filter(mobile=m, name__iexact=nm or "", is_deleted=False).exclude(club=club).first() if nm else None
        if elsewhere:
            raise Rule(f"{who} {nm} ({m}) is a customer of another club.")
        nm = nm or person_name({"n": name}, "n", label=f"{who} name")
        c = Customer.objects.create(club=club, name=nm, mobile=m, coach=coach or coach_for(club, None, required=False),
                                    created_by=request.user, created_at=at(on))
        audit(request, "create", "customer", c, after={"name": c.name, "mobile": c.mobile, "past_entry": True})
    elif day_of(c.created_at) > on:
        Customer.objects.filter(pk=c.pk).update(created_at=at(on))
        c.created_at = at(on)
    return c


def backfill_one(request, club, row):
    """row: number, batch, purpose, issued_on, holder_name, holder_mobile, friend_name, friend_mobile, day1, day2.
    Creates the coupon issue with its past date (and the friend's visit / days). Call inside a transaction."""
    try:
        n = int(str(row.get("number") or "").strip().lstrip("#"))
    except ValueError:
        raise Rule("Enter the coupon number.")
    units = CouponUnit.objects.select_for_update().select_related("batch").filter(club=club, number=n)
    b = str(row.get("batch") or "").strip()
    if b:
        units = units.filter(Q(batch__code__iexact=b) | Q(batch_id=int(b) if b.isdigit() else -1))
    units = list(units)
    if not units:
        raise Rule(f"#{n} isn't in this club's coupon ranges. Ask the Super Admin to allocate that range first.")
    if len(units) > 1:
        raise Rule(f"#{n} is in more than one batch ({', '.join(u.batch.code for u in units)}). Say which batch.")
    unit = units[0]
    if unit.status == "ISSUED":
        raise Rule(f"{unit.label()} is already in the app as given out.")
    purpose = PURPOSES.get(str(row.get("purpose") or "").strip().upper())
    if not purpose:
        raise Rule("Choose what the coupon was for: Trial, CVC or Weekly.")
    issued = parse_day(row.get("issued_on"), "issue date", required=True)
    d1 = parse_day(row.get("day1"), "friend's Day 1 date")
    d2 = parse_day(row.get("day2"), "friend's Day 2 date")
    has_friend = bool(str(row.get("friend_mobile") or "").strip() or str(row.get("friend_name") or "").strip())
    if (d1 or d2) and not has_friend:
        raise Rule("Day 1 / Day 2 dates need the friend's name and mobile.")
    if d2 and not d1:
        raise Rule("Day 2 needs a Day 1 date.")
    if d1 and d1 < issued:
        raise Rule("The friend's Day 1 can't be before the coupon was given.")
    if d1 and d2 and d2 <= d1:
        raise Rule("Day 2 must be on a later date than Day 1.")

    holder = _person(request, club, row.get("holder_name"), row.get("holder_mobile"), issued, "Given-to")
    coach = holder.coach or coach_for(club, None)
    if not holder.coach:
        holder.coach = coach
        holder.save(update_fields=["coach"])
    link = {}
    note = ""
    if purpose == "TRIAL":
        t = getattr(holder, "trial", None) if hasattr(holder, "trial") else None
        if not t:
            t = Trial.objects.create(customer=holder, club=club, start_date=issued, created_by=request.user, created_at=at(issued))
            note = "trial started"
        if hasattr(t, "coupon"):
            raise Rule(f"{holder.name} already has a trial coupon.")
        link["trial"] = t
    else:
        m = getattr(holder, "cvc", None) if hasattr(holder, "cvc") else None
        if not m:
            m = CvcMembership.objects.create(customer=holder, club=club, start_date=issued, created_by=request.user, created_at=at(issued),
                                             trial=getattr(holder, "trial", None) if hasattr(holder, "trial") else None)
            note = "marked CVC member"
        if purpose == "CVC":
            if hasattr(m, "coupon"):
                raise Rule(f"{holder.name} already has a CVC coupon.")
            link["cvc"] = m
        else:
            week = issued - timedelta(days=issued.weekday())
            w = WeeklyResult.objects.filter(customer=holder, week_start=week).first()
            if w and hasattr(w, "coupon"):
                raise Rule(f"{holder.name} already got a Weekly Results coupon for the week of {week:%d/%m/%Y}.")
            if not w:
                w = WeeklyResult.objects.create(customer=holder, club=club, week_start=week, award_approved=True, created_by=request.user, created_at=at(issued))
            else:
                w.award_approved = True
                w.save(update_fields=["award_approved"])
            link["weekly"] = w
    issue = CouponIssue.objects.create(unit=unit, customer=holder, club=club, purpose=purpose, coach=coach, created_by=request.user,
                                       created_at=at(issued), expires_on=issued + timedelta(days=unit.batch.valid_days), **link)
    unit.status = "ISSUED"
    unit.save(update_fields=["status"])
    friend = None
    if has_friend:
        on = d1 or issued
        friend = _person(request, club, row.get("friend_name"), row.get("friend_mobile"), on, "Friend's", coach=coach)
        if friend.id == holder.id:
            raise Rule("The friend is the same person as the coupon holder.")
        prev = ReferralVisit.objects.filter(visitor=friend).first()
        if prev:
            raise Rule(f"{friend.name} ({friend.mobile}) has already visited with another coupon. A person can use only one.")
        v = ReferralVisit.objects.create(issue=issue, visitor=friend, club=club, coach=coach, inviter_name=holder.name,
                                         inviter_mobile=holder.mobile, created_by=request.user, created_at=at(on))
        if friend.source == "WALKIN":
            friend.source = "COUPON"
            friend.save(update_fields=["source"])
        for n_, day in ((1, d1), (2, d2)):
            if day:
                Redemption.objects.create(visit=v, club=club, day=n_, created_by=request.user, created_at=at(day))
    audit(request, "past_coupon", "coupon_issue", issue, club=club,
          after={"coupon": unit.label(), "holder": holder.id, "purpose": purpose, "issued": d(issued), "friend": friend.id if friend else None,
                 "day1": d(d1), "day2": d(d2)})
    msg = f"{unit.label()} added: given to {holder.name} on {issued:%d/%m/%Y}"
    if friend:
        msg += f", used by {friend.name}" + (f" (Day 1 {d1:%d/%m}" + (f", Day 2 {d2:%d/%m}" if d2 else "") + ")" if d1 else "")
    if note:
        msg += f" · {holder.name} {note}"
    return {"issue": issue.id, "coupon": unit.label(), "message": msg + "."}


@api_view(["POST"])
@permission_classes([OwnerOrAdmin])
def past_coupon(request):
    club = write_club(request, request.data)
    with transaction.atomic():
        out = backfill_one(request, club, request.data)
    return Response(out, status=201)


# ------------------------------------------------------------------------------------------------ Excel
COLS = [("number", "Coupon number", True), ("batch", "Batch", False), ("purpose", "Coupon for", True), ("issued_on", "Given on", True),
        ("holder_name", "Given to name", True), ("holder_mobile", "Given to mobile", True), ("friend_name", "Friend name", False),
        ("friend_mobile", "Friend mobile", False), ("day1", "Friend Day 1 on", False), ("day2", "Friend Day 2 on", False)]


def _norm(h):
    return re.sub(r"[^a-z0-9]", "", str(h or "").lower())


def read_rows(f):
    from openpyxl import load_workbook
    try:
        wb = load_workbook(f, read_only=True, data_only=True)
    except Exception:
        raise Rule("This file couldn't be read. Download the template, copy your rows into it and upload that.")
    ws = wb["Old coupons"] if "Old coupons" in wb.sheetnames else wb.worksheets[0]
    rows = list(ws.iter_rows(values_only=True))
    hi = next((i for i, r in enumerate(rows[:10]) if r and any(_norm(x) == "couponnumber" for x in r)), None)
    if hi is None:
        raise Rule("Couldn't find the column “Coupon number”. Use the template.")
    head = [_norm(x) for x in rows[hi]]
    idx = {}
    for key, label, req in COLS:
        if _norm(label) in head:
            idx[key] = head.index(_norm(label))
        elif req:
            raise Rule(f"The column “{label}” is missing. Use the template.")
    out = []
    for n, r in enumerate(rows[hi + 1:], start=hi + 2):
        vals = {k: (r[i] if i < len(r) else None) for k, i in idx.items()}
        for k, v in vals.items():
            if isinstance(v, float) and v.is_integer():
                vals[k] = int(v)
            elif isinstance(v, str):
                vals[k] = v.strip()
        if not any(v not in (None, "") for v in vals.values()):
            continue
        out.append((n, vals))
    if not out:
        raise Rule("The sheet has no rows to bring in.")
    if len(out) > 2000:
        raise Rule("At most 2,000 rows per file. Split it into smaller files.")
    return out


class _DryRun(Exception):
    pass


@api_view(["POST"])
@permission_classes([OwnerOrAdmin])
def past_import(request):
    """Upload the Old coupons sheet. commit=0 checks every row; commit=1 brings them all in (only if every row is fine)."""
    club = write_club(request, request.data)
    f = request.FILES.get("file")
    if not f:
        raise Rule("Choose the Excel file.")
    if f.size > 5 * 1024 * 1024:
        raise Rule("The file is too big. Keep it under 5 MB.")
    rows = read_rows(f)
    commit = str(request.data.get("commit", "0")) in ("1", "true", "yes")
    errors, done = [], []
    try:
        with transaction.atomic():
            seen = {}
            for n, vals in rows:
                key = (str(vals.get("number") or "").strip().lstrip("#"), str(vals.get("batch") or "").strip().upper())
                if key[0] and key in seen:
                    errors.append(f"Row {n}: coupon #{key[0]} is already on row {seen[key]} of this file.")
                    continue
                seen[key] = n
                try:
                    with transaction.atomic():
                        done.append({"row": n, **backfill_one(request, club, vals)})
                except Rule as e:
                    errors.append(f"Row {n}: {e.detail}")
            if errors or not commit:
                raise _DryRun()
    except _DryRun:
        pass
    ok = not errors
    if commit and ok:
        audit(request, "past_import", "import", None, club=club, after={"rows": len(done)})
    return Response({"ok": ok, "rows": len(rows), "errors": errors[:200], "more_errors": max(0, len(errors) - 200),
                     "created": bool(commit and ok), "count": len(done), "preview": [x["message"] for x in done[:8]]})


@api_view(["GET"])
@permission_classes([OwnerOrAdmin])
def past_template(request):
    from io import BytesIO

    from django.http import HttpResponse
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    from openpyxl.worksheet.datavalidation import DataValidation
    wb = Workbook()
    ws = wb.active
    ws.title = "Old coupons"
    ws.append([label for _, label, _ in COLS])
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor="0F3B32")
    ws.append([3301, "PB-0001", "Trial", "05/11/2026", "Lakshmi", "9876543210", "Ramesh", "9123456780", "06/11/2026", "07/11/2026"])
    ws.append([3302, "", "CVC", "12/11/2026", "Suresh", "9988776655", "", "", "", ""])
    for col, w in zip("ABCDEFGHIJ", (15, 10, 12, 13, 18, 16, 16, 16, 16, 16)):
        ws.column_dimensions[col].width = w
    dv = DataValidation(type="list", formula1='"Trial,CVC,Weekly"', allow_blank=False)
    ws.add_data_validation(dv)
    dv.add("C2:C2001")
    help_ = wb.create_sheet("How to fill")
    for line in ["One row per coupon that was given out before the app. Delete the two example rows.",
                 "Coupon number: the number printed on the coupon. It must be in your club's range.",
                 "Batch: only needed when the same number is in two batches (e.g. PB-0001).",
                 "Coupon for: Trial, CVC or Weekly.",
                 "Given on / Day 1 on / Day 2 on: dates like 25/11/2026. Not in the future.",
                 "Given to: the customer who got the coupon. Found by mobile, or added if new.",
                 "Friend: who came with the coupon (leave empty if nobody came). Day 2 must be after Day 1.",
                 "Upload the file: the app checks every row first and brings nothing in until all rows are fine."]:
        help_.append([line])
    help_.column_dimensions["A"].width = 110
    buf = BytesIO()
    wb.save(buf)
    resp = HttpResponse(buf.getvalue(), content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    resp["Content-Disposition"] = 'attachment; filename="old-coupons-template.xlsx"'
    return resp
