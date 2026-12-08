"""Club scoping, edit permissions, audit logging and JSON shapes shared by the API views."""
import re
from datetime import timedelta

from django.utils import timezone

from .errors import Forbidden, Rule
from .models import AuditLog, Club, Coach, Customer

MOBILE_RE = re.compile(r"^[6-9]\d{9}$")


def clean_mobile(value, required=True):
    m = re.sub(r"\D", "", str(value or ""))
    if len(m) == 12 and m.startswith("91"):
        m = m[2:]
    if not m and not required:
        return ""
    if not MOBILE_RE.match(m):
        raise Rule("Enter a 10-digit mobile number starting with 6, 7, 8 or 9.")
    return m


def text(data, key, required=True, label=None, max_len=255):
    v = str(data.get(key) or "").strip()
    if required and not v:
        raise Rule(f"{label or key.replace('_', ' ').capitalize()} is required.")
    return v[:max_len]


def _name_problem(v):
    import unicodedata
    if any(ch.isdigit() for ch in v):
        return "can't have numbers"
    if any(not (ch.isalpha() or ch in " .'-" or unicodedata.category(ch).startswith("M")) for ch in v):
        return "can only have letters (and . ' -)"
    if sum(ch.isalpha() for ch in v) < 2:
        return "needs at least 2 letters"
    return ""


def person_name(data, key, required=True, label=None, max_len=120):
    """A person's name: letters (any script), spaces and . ' - only."""
    v = re.sub(r"\s+", " ", text(data, key, required, label, max_len))
    if v and (why := _name_problem(v)):
        raise Rule(f"{label or key.replace('_', ' ').capitalize()} {why}.")
    return v


HL_RE = re.compile(r"^(?=.*\d)[A-Z0-9-]{4,20}$")


def hl_id(data, key, required=True, label=None, max_len=40):
    """Herbalife ID: 4-20 letters / digits, with at least one digit. Stored in capitals."""
    v = re.sub(r"\s", "", text(data, key, required, label, max_len)).upper()
    if v and not HL_RE.match(v):
        raise Rule(f"{label or 'Herbalife ID'} should be 4 to 20 letters and numbers, e.g. 21Y0123456.")
    return v


def parse_date(value, label, required=True, not_future=False, min_date=None):
    """Turn "2026-11-24" into a date, with a clear message instead of a server error."""
    from datetime import date
    v = str(value or "").strip()
    if not v:
        if required:
            raise Rule(f"Choose the {label}.")
        return None
    try:
        dt = date.fromisoformat(v[:10])
    except ValueError:
        raise Rule(f"The {label} isn't a valid date.")
    if not_future and dt > timezone.localdate():
        raise Rule(f"The {label} can't be in the future.")
    if min_date and dt < min_date:
        raise Rule(f"The {label} is too far in the past.")
    return dt


def number(value, label, lo, hi):
    if value in (None, ""):
        return None
    try:
        n = round(float(value), 1)
    except (TypeError, ValueError):
        raise Rule(f"{label} must be a number.")
    if not lo <= n <= hi:
        raise Rule(f"{label} should be between {lo:g} and {hi:g}.")
    return n


# ---------- scope ----------
def read_club(request):
    """Club to read from. Staff: always their own. Admin: ?club=<id> or None (all clubs)."""
    u = request.user
    if not u.is_admin:
        if not u.club_id:                       # a staff login without a club must never see every club
            raise Forbidden("Your login isn't linked to a club. Ask the Super Admin.")
        return u.club
    cid = request.query_params.get("club")
    return Club.objects.filter(pk=cid).first() if cid else None


def write_club(request, data=None):
    """Club a new record belongs to. Admin must say which club; staff get their own. Disabled clubs are read-only."""
    u = request.user
    if u.is_admin:
        cid = (data or {}).get("club") or request.query_params.get("club")
        club = Club.objects.filter(pk=cid).first() if cid else None
        if not club:
            raise Rule("Choose a club first.")
    else:
        club = u.club
    if not club.is_active:
        raise Forbidden(f"{club.name} is disabled. Enable the club before entering data.")
    return club


def scoped(qs, request, field="club"):
    club = read_club(request)
    return qs.filter(**{field: club}) if club else qs


def get_scoped(model, request, pk, field="club"):
    obj = model.objects.filter(pk=pk).first()
    if not obj:
        raise Rule("That record doesn't exist.")
    club = _club_of(obj, field)
    if not request.user.is_admin and club != request.user.club:
        raise Rule("That record doesn't exist.")       # never reveal other clubs' records
    return obj


def _club_of(obj, field="club"):
    cur = obj
    for part in field.split("__"):
        cur = getattr(cur, part)
    return cur


def can_change(user, obj):
    """Super Admin: anything. Club Owner: anything in their club. Supervisor: only what they entered."""
    if user.is_admin:
        return True
    if getattr(obj, "club_id", None) != user.club_id:
        return False
    if user.role == "OWNER":
        return True
    return getattr(obj, "created_by_id", None) == user.id


def require_change(user, obj):
    if not can_change(user, obj):
        raise Forbidden("You can only change records you entered yourself.")
    club = getattr(obj, "club", None)
    if club is not None and not club.is_active:
        raise Forbidden(f"{club.name} is disabled. Enable the club before changing data.")


def upline(data, required=True):
    """Sponsor / upline details: name, mobile and Herbalife ID (all required)."""
    name = person_name(data, "upline_name", required, label="Upline / sponsor name", max_len=120)
    mob = clean_mobile(data.get("upline_mobile"), required=required)
    hid = hl_id(data, "upline_herbalife_id", required, label="Upline / sponsor Herbalife ID", max_len=40)
    return {"upline_name": name, "upline_mobile": mob, "upline_herbalife_id": hid}


def club_owner(club):
    """The person running the club: its Club Owner login, or a Super Admin who runs it."""
    from .models import User
    return User.objects.filter(club=club, role="OWNER", is_active=True).first() or (
        club.admin_owner if club.admin_owner_id and club.admin_owner.is_active else None)


def sync_head_coach(club):
    """The Owner is the club's Head coach. Keep that coach record in step with their login."""
    owner = club_owner(club)
    Coach.objects.filter(club=club, is_head=True).exclude(user=owner).update(is_head=False, is_active=False)
    if not owner:
        return None
    coach = (Coach.objects.filter(club=club, user=owner).first()
             or (Coach.objects.filter(club=club, mobile=owner.mobile).first() if owner.mobile else None)
             or Coach(club=club))
    coach.user, coach.is_head, coach.is_active = owner, True, True
    coach.name = owner.get_full_name() or owner.username
    coach.mobile = owner.mobile or coach.mobile
    coach.herbalife_id = owner.herbalife_id or coach.herbalife_id
    for f in ("upline_name", "upline_mobile", "upline_herbalife_id"):
        setattr(coach, f, getattr(owner, f) or getattr(coach, f))
    coach.save()
    return coach


def head_coach(club):
    return Coach.objects.filter(club=club, is_head=True, is_active=True).first() or sync_head_coach(club)


def coach_for(club, coach_id, required=True):
    if not coach_id:
        hc = head_coach(club)            # nobody picked: the Owner (Head coach) is responsible
        if hc:
            return hc
        if required:
            raise Rule("Choose the responsible wellness coach.")
        return None
    c = Coach.objects.filter(pk=coach_id, club=club, is_active=True).first()
    if not c:
        raise Rule("Choose an active coach from this club's coach list.")
    return c


def customer_for(club, cid):
    c = Customer.objects.filter(pk=cid, club=club, is_deleted=False).first()
    if not c:
        raise Rule("Choose a customer from this club.")
    return c


# ---------- audit ----------
def audit(request, action, entity, obj=None, before=None, after=None, club=None):
    ip = (request.META.get("HTTP_X_FORWARDED_FOR") or request.META.get("REMOTE_ADDR") or "").split(",")[0].strip() or None
    AuditLog.objects.create(
        actor=request.user if request.user.is_authenticated else None,
        club=club or getattr(obj, "club", None) if not isinstance(obj, Club) else obj,
        action=action, entity=entity, entity_id=str(getattr(obj, "pk", "") or ""),
        before=before, after=after, ip=ip)


def snapshot(obj, fields):
    out = {}
    for f in fields:
        v = getattr(obj, f, None)
        out[f] = v.isoformat() if hasattr(v, "isoformat") else (v.pk if hasattr(v, "pk") else v)
    return out


# ---------- JSON shapes ----------
def d(v):
    return v.isoformat() if v else None


def club_json(c, stats=None):
    out = {"id": c.id, "name": c.name, "city": c.city, "state": c.state, "address": c.address, "pincode": c.pincode,
           "owner_name": c.owner_name, "owner_mobile": c.owner_mobile, "is_active": c.is_active,
           "admin_owner": c.admin_owner_id, "admin_owner_name": (c.admin_owner.get_full_name() or c.admin_owner.username) if c.admin_owner_id else None}
    if stats is not None:
        out.update(stats)
    return out


def user_json(u):
    return {"id": u.id, "username": u.username, "name": u.get_full_name() or u.username, "first_name": u.first_name,
            "last_name": u.last_name, "role": u.role, "mobile": u.mobile, "herbalife_id": u.herbalife_id,
            "club": u.club_id, "club_name": u.club.name if u.club else None, "is_active": u.is_active,
            "upline_name": u.upline_name, "upline_mobile": u.upline_mobile, "upline_herbalife_id": u.upline_herbalife_id,
            "must_change_password": u.must_change_password, "hide_guide": u.hide_guide,
            "last_login": d(u.last_login) if u.last_login else None,
            "temp_password_expires": d(u.temp_password_expires) if u.temp_password_expires else None,
            "owned_clubs": [{"id": c.id, "name": c.name, "city": c.city} for c in u.admin_clubs.filter(is_active=True)] if u.role == "ADMIN" else []}


def coach_json(c):
    return {"id": c.id, "name": c.name, "mobile": c.mobile, "herbalife_id": c.herbalife_id, "is_active": c.is_active, "club": c.club_id,
            "is_head": c.is_head,
            "upline_name": c.upline_name, "upline_mobile": c.upline_mobile, "upline_herbalife_id": c.upline_herbalife_id}


OPEN_COUPON_DAYS = 7


def open_coupon(c, exclude=None):
    """A coupon this customer got in the last 7 days that no friend has used yet. While one exists they get no new coupon."""
    since = timezone.now() - timedelta(days=OPEN_COUPON_DAYS)
    qs = c.issues.filter(visit__isnull=True, created_at__gte=since).select_related("unit__batch").order_by("-created_at")
    if exclude:
        qs = qs.exclude(pk=exclude)
    return qs.first()


def open_coupon_msg(c, i):
    until = timezone.localtime(i.created_at).date() + timedelta(days=OPEN_COUPON_DAYS)
    return (f"{c.name} already has coupon {i.unit.label()} ({i.get_purpose_display()}, given {timezone.localtime(i.created_at):%d %b}) "
            f"that no friend has used yet. A new coupon can be given once a friend uses it, or from {until:%d %b}.")


def eligibility(c):
    """What a customer can get a coupon for, in SRS order: trial → CVC → weekly award."""
    trial = getattr(c, "trial", None) if hasattr(c, "trial") else None
    cvc = getattr(c, "cvc", None) if hasattr(c, "cvc") else None
    trial_coupon = bool(trial and hasattr(trial, "coupon"))
    cvc_coupon = bool(cvc and hasattr(cvc, "coupon"))
    award = c.weekly_results.filter(award_approved=True, coupon__isnull=True).first()

    if cvc:
        t = ("Promoted to CVC", True)
    elif trial_coupon:
        t = ("Trial coupon already given", True)
    else:
        t = ("Available", False)
    if not trial or not trial.is_completed:
        v = ("Requires completed trial", True)
    elif not cvc:
        v = ("Convert to CVC first", True)
    elif cvc_coupon:
        v = ("CVC coupon already given", True)
    else:
        v = ("Available", False)
    if not cvc:
        w = ("Requires CVC first", True)
    elif award:
        w = ("Award approved", False)
    else:
        w = ("Needs approved award", True)
    oc = open_coupon(c)
    if oc:                                   # an unused coupon from this week blocks every new coupon
        lock = (f"Unused {oc.unit.label()}", True)
        t, v, w = (lock if not x[1] else x for x in (t, v, w))
    return [
        {"key": "TRIAL", "label": "3 Days Trial", "hint": "Once per person, across all clubs", "state": t[0], "locked": t[1]},
        {"key": "CVC", "label": "CVC Membership", "hint": "After the trial is completed", "state": v[0], "locked": v[1]},
        {"key": "WEEKLY", "label": "Weekly Results", "hint": "Best Results award, CVC members only", "state": w[0], "locked": w[1]},
    ]


def stage(c):
    cvc = hasattr(c, "cvc")
    trial = c.trial if hasattr(c, "trial") else None
    if cvc:
        return "CVC member"
    if trial and trial.is_completed:
        return "Trial done"
    if trial:
        return "In trial"
    vis = getattr(c, "is_visitor", None)
    if vis is None:
        vis = c.visits.exists()
    return "Visitor" if vis else "New"


def customer_json(c, full=False):
    out = {"id": c.id, "name": c.name, "mobile": c.mobile, "gender": c.gender, "dob": d(c.dob), "notes": c.notes,
           "club": c.club_id, "coach": c.coach_id, "coach_name": c.coach.name if c.coach else None, "stage": stage(c),
           "created_by": c.created_by_id, "created_at": d(c.created_at), "source": c.source, "source_label": c.get_source_display(),
           "referrer_name": c.referrer_name, "referrer_mobile": c.referrer_mobile, "source_note": c.source_note}
    if full:
        v = c.visits.select_related("issue__unit__batch", "issue__customer").prefetch_related("redemptions").first()
        if v:
            days = {r.day: r for r in v.redemptions.all() if not r.is_void}
            d1 = timezone.localtime(days[1].created_at).date() if 1 in days else None
            out["visit"] = {"id": v.id, "complimentary": v.is_complimentary, "coupon": v.coupon_label(), "color": v.issue.unit.batch.color if v.issue_id else None,
                            "coupon_number": v.issue.unit.number if v.issue_id else None, "inviter": v.inviter_name,
                            "inviter_id": v.issue.customer_id if v.issue_id else None, "at": d(v.created_at),
                            "expired": bool(v.issue_id and v.issue.is_expired), "paused": bool(v.issue_id and v.issue.is_paused),
                            "days": [{"id": r.id, "day": r.day, "at": d(r.created_at)} for r in days.values()],
                            "can_d1": 1 not in days, "can_d2": 1 in days and 2 not in days and d1 < timezone.localdate(),
                            "d2_opens": d(d1 + timedelta(days=1)) if d1 and 2 not in days else None}
        else:
            out["visit"] = None
        trial = c.trial if hasattr(c, "trial") else None
        out["trial"] = trial_json(trial) if trial else None
        out["cvc"] = {"id": c.cvc.id, "start_date": d(c.cvc.start_date)} if hasattr(c, "cvc") else None
        out["purposes"] = eligibility(c)
        oc = open_coupon(c)
        out["family"] = [{"id": f.id, "name": f.name} for f in Customer.objects.filter(club_id=c.club_id, mobile=c.mobile, is_deleted=False).exclude(pk=c.pk).order_by("name")[:10]]
        out["open_coupon"] = {"coupon": oc.unit.label(), "color": oc.unit.batch.color, "purpose": oc.get_purpose_display(),
                              "message": open_coupon_msg(c, oc)} if oc else None
        out["coupons"] = [issue_json(i) for i in c.issues.select_related("unit__batch", "coach").all()]
    return out


def trial_state(t):
    """Plain-words status and what can be done today."""
    today = timezone.localdate()
    marks = [getattr(t, f"day{n}_at") for n in (1, 2, 3)]
    done = [bool(getattr(t, f"day{n}")) for n in (1, 2, 3)]
    n_done = sum(done)
    last = max([timezone.localtime(m).date() for m in marks if m], default=None)
    member = hasattr(t.customer, "cvc")
    comp = None                      # last complimentary visit day: trial Day 1 has to come after it
    if n_done == 0:
        from .models import Redemption
        at = Redemption.objects.filter(visit__visitor=t.customer, is_void=False).order_by("-created_at").values_list("created_at", flat=True).first()
        comp = timezone.localtime(at).date() if at else None
    if member:
        label, tone = "Joined CVC", "good"
    elif comp and comp >= today:
        label, tone = "Day 1 from tomorrow", "warn"
    elif n_done == 3:
        label, tone = "Completed", "good"
    elif last and (today - last).days >= 2:
        label, tone = f"Missed · last visit {last:%d %b}", "bad"
    elif last == today:
        label, tone = f"Day {n_done} done today · Day {n_done + 1} tomorrow", "warn"
    else:
        label, tone = f"Day {n_done + 1} due today", "gold"
    next_day = n_done + 1 if n_done < 3 else None
    can_mark = bool(next_day and not member and (last is None or last < today) and not (comp and comp >= today))
    undo = n_done if n_done and marks[n_done - 1] and timezone.localtime(marks[n_done - 1]).date() == today and not member else None
    return {"label": label, "tone": tone, "next_day": next_day, "can_mark": can_mark, "undo_day": undo, "comp_today": bool(comp and comp >= today)}


def trial_json(t):
    return {"id": t.id, "customer": t.customer_id, "customer_name": t.customer.name, "customer_mobile": t.customer.mobile,
            "start_date": d(t.start_date), "days": [t.day1, t.day2, t.day3], "days_at": [d(t.day1_at), d(t.day2_at), d(t.day3_at)],
            "status": t.status, "has_coupon": hasattr(t, "coupon"), "member": hasattr(t.customer, "cvc"),
            "created_by": t.created_by_id, "club": t.club_id, **trial_state(t)}


def issue_status(i, v=None):
    if v is None:
        v = i.visit if hasattr(i, "visit") else None
    if v:
        days = {r.day for r in v.redemptions.all() if not r.is_void}
        if 2 in days:
            return "Day 2 done"
        if 1 in days:
            return "Expired" if i.is_expired else "Day 1 done"
        return "Expired" if i.is_expired else "Friend registered"
    if i.is_paused:
        return "Paused"
    return "Expired" if i.is_expired else "Waiting"


def issue_json(i):
    v = getattr(i, "visit", None) if hasattr(i, "visit") else None
    return {"id": i.id, "coupon": i.unit.label(), "batch": i.unit.batch.code, "color": i.unit.batch.color, "number": i.unit.number,
            "customer": i.customer_id, "customer_name": i.customer.name, "customer_mobile": i.customer.mobile, "purpose": i.purpose,
            "purpose_label": i.get_purpose_display(), "coach_name": i.coach.name, "issued_at": d(i.created_at),
            "is_paused": i.is_paused, "visitor_name": v.visitor.name if v else None, "club": i.club_id,
            "created_by": i.created_by_id, "expires_on": d(i.expires_on), "status": issue_status(i, v), "trial": i.trial_id,
            "weekly": i.weekly_id, "cvc": i.cvc_id}


def visit_json(v):
    reds = [r for r in v.redemptions.all() if not r.is_void]
    days = {r.day for r in reds}
    return {"id": v.id, "visitor": v.visitor_id, "visitor_name": v.visitor.name, "visitor_mobile": v.visitor.mobile,
            "coupon": v.coupon_label(), "complimentary": v.is_complimentary, "color": v.issue.unit.batch.color if v.issue_id else None, "inviter_name": v.inviter_name, "coach_name": v.coach.name,
            "day1": 1 in days, "day2": 2 in days, "club": v.club_id, "visited_at": d(v.created_at),
            "redemptions": [{"id": r.id, "day": r.day, "at": d(r.created_at), "created_by": r.created_by_id} for r in reds]}


def now():
    return timezone.now()
