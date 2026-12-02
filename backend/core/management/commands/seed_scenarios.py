"""Add clearly marked TEST customers to real clubs, covering every date-based scenario
(trial completed yesterday / today, Day 2 or Day 3 due today, missed, coupons expiring today, ...).
Your real customers and your real coupon stock are not touched, and everything can be removed again.

  python manage.py seed_scenarios                       every club
  python manage.py seed_scenarios --club "Sneha Wellness World"
  python manage.py seed_scenarios --remove              delete all test records again

Test customers are named "Test · ...", carry the note #testdata, and use coupons from a separate
TEST-01 batch numbered far above every real batch (900000+), so a test number never matches a real coupon."""
import random
from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from core.helpers import sync_head_coach
from core.models import (Allocation, AuditLog, Club, Coach, CouponIssue, CouponUnit, Customer, CvcMembership, PrintBatch,
                         Redemption, ReferralVisit, Trial, User, WeeklyResult)

TAG = "#testdata"
BATCH = "TEST-01"
FIRST_NUMBER = 80001
PER_CLUB = 20
NAMES = ["Anitha", "Bhavana", "Chaitanya", "Deepika", "Eswar", "Farhana", "Gayathri", "Harika", "Imran", "Jyothsna", "Karthik",
         "Lalitha", "Manoj", "Nandini", "Omkar", "Pavani", "Rahul", "Sirisha", "Tarun", "Uma", "Varun", "Yamini", "Zoya", "Asif"]


class Command(BaseCommand):
    help = "Add (or --remove) marked TEST customers with every trial / coupon date scenario to real clubs."

    def add_arguments(self, p):
        p.add_argument("--club", action="append", help="Only this club (repeat for more). Default: every active club.")
        p.add_argument("--remove", action="store_true", help="Delete every test record this command added.")

    def handle(self, club, remove, **kw):
        if remove:
            return self.remove()
        clubs = list(Club.objects.filter(is_active=True).exclude(name__startswith="Demo · ").order_by("id"))
        if club:
            wanted = {c.lower() for c in club}
            clubs = [c for c in clubs if c.name.lower() in wanted]
            missing = wanted - {c.name.lower() for c in clubs}
            if missing:
                raise CommandError("No active club named: " + ", ".join(sorted(missing)))
        if not clubs:
            raise CommandError("No clubs to add test data to.")
        already = set(Customer.objects.filter(notes__contains=TAG).values_list("club_id", flat=True))
        clubs = [c for c in clubs if c.id not in already]
        if not clubs:
            self.stdout.write("These clubs already have test data. Run with --remove first to start again.")
            return
        random.seed()
        self.mobiles = set(Customer.objects.values_list("mobile", flat=True)) | set(User.objects.exclude(mobile=None).values_list("mobile", flat=True))
        self.today = timezone.localdate()
        with transaction.atomic():
            admin = User.objects.filter(role="ADMIN", is_active=True).order_by("id").first()
            batch = PrintBatch.objects.filter(code=BATCH).first()
            last = CouponUnit.objects.filter(batch=batch).order_by("-number").values_list("number", flat=True).first() if batch else None
            if not batch:          # start above every real coupon number, so a test number never matches a real one
                real_max = PrintBatch.objects.exclude(code=BATCH).order_by("-end_number").values_list("end_number", flat=True).first() or 0
                last = max(FIRST_NUMBER, (real_max // 1000 + 1) * 1000 + 900000) - 1
            end = last + PER_CLUB * len(clubs)
            if batch:
                PrintBatch.objects.filter(pk=batch.pk).update(end_number=end)
            else:
                batch = PrintBatch.objects.create(code=BATCH, name="TEST coupons (remove with seed_scenarios --remove)", start_number=last + 1,
                                                  end_number=end, valid_days=30, color="#9B3530", created_by=admin)
            for c in clubs:
                self.club(c, batch, admin)
        self.stdout.write(self.style.SUCCESS(
            f"Added test customers to {len(clubs)} club(s): " + ", ".join(c.name for c in clubs) + ".\n"
            "Look for names starting with \"Test · \". Remove them all with: seed_scenarios --remove"))

    # ------------------------------------------------------------------
    def mobile(self):
        while True:
            m = random.choice("6789") + "".join(random.choice("0123456789") for _ in range(9))
            if m not in self.mobiles:
                self.mobiles.add(m)
                return m

    def at(self, days_ago, hour=10):
        t = timezone.localtime() - timedelta(days=days_ago)
        h = min(hour, timezone.localtime().hour) if days_ago == 0 else hour     # never in the future today
        return t.replace(hour=h, minute=random.randint(0, 59) if days_ago else 0, second=0, microsecond=0)

    @staticmethod
    def stamp(obj, **fields):
        type(obj).objects.filter(pk=obj.pk).update(**fields)
        for k, v in fields.items():
            setattr(obj, k, v)

    def club(self, club, batch, admin):
        coach = Coach.objects.filter(club=club, is_head=True, is_active=True).first() or sync_head_coach(club) \
            or Coach.objects.filter(club=club, is_active=True).first()
        if not coach:
            coach = Coach.objects.create(club=club, name="Test · Coach", mobile=self.mobile(), herbalife_id=f"TESTCOACH{club.id}", created_by=admin)
        actor = coach.user or admin
        # this club's slice of the TEST batch
        start = (CouponUnit.objects.filter(batch=batch).order_by("-number").values_list("number", flat=True).first() or batch.start_number - 1) + 1
        end = start + PER_CLUB - 1
        CouponUnit.objects.bulk_create([CouponUnit(batch=batch, number=n, status="ALLOCATED", club=club) for n in range(start, end + 1)])
        alloc = Allocation.objects.create(batch=batch, club=club, start_number=start, end_number=end, created_by=admin)
        CouponUnit.objects.filter(batch=batch, number__gte=start, number__lte=end).update(allocation=alloc)
        units = iter(CouponUnit.objects.filter(allocation=alloc).order_by("number"))
        names = iter(random.sample(NAMES, len(NAMES)))

        def customer(label, days_ago=10, source="WALKIN", **extra):
            c = Customer.objects.create(club=club, name=f"Test · {next(names)} ({label})", mobile=self.mobile(), coach=coach,
                                        source=source, notes=f"{TAG} {label}", created_by=actor, **extra)
            self.stamp(c, created_at=self.at(days_ago, 9))
            return c

        def issue(holder, days_ago, purpose="WEEKLY", expires_in=None, paused=False):
            u = next(units)
            u.status = "ISSUED"
            u.save(update_fields=["status"])
            when = self.at(days_ago, 11)
            exp = self.today + timedelta(days=expires_in) if expires_in is not None else when.date() + timedelta(days=batch.valid_days)
            i = CouponIssue.objects.create(unit=u, customer=holder, club=club, purpose=purpose, coach=coach, created_by=actor,
                                           expires_on=exp, is_paused=paused, pause_reason="Reported lost (test)" if paused else "")
            self.stamp(i, created_at=when)
            return i

        def visit(i, friend, day_dates):
            v = ReferralVisit.objects.create(issue=i, visitor=friend, club=club, coach=coach, inviter_name=i.customer.name if i else "Test referrer",
                                             inviter_mobile=i.customer.mobile if i else "", created_by=actor)
            self.stamp(v, created_at=self.at(day_dates[0] if day_dates else 0, 12))
            for n, days_ago in enumerate(day_dates, start=1):
                r = Redemption.objects.create(visit=v, club=club, day=n, created_by=actor)
                self.stamp(r, created_at=self.at(days_ago, 12))
            return v

        def trial(c, day_dates, started_days_ago=None):
            first = started_days_ago if started_days_ago is not None else (day_dates[0] if day_dates else 0)
            t = Trial.objects.create(customer=c, club=club, created_by=actor, start_date=self.today - timedelta(days=first))
            self.stamp(t, created_at=self.at(first, 8))
            for n, days_ago in enumerate(day_dates, start=1):
                setattr(t, f"day{n}", True)
                setattr(t, f"day{n}_at", self.at(days_ago, 8))
            if len(day_dates) == 3:
                t.completed_at = t.day3_at
            t.save()
            return t

        def cvc(c, days_ago, weeks=0):
            m = CvcMembership.objects.create(customer=c, club=club, start_date=self.today - timedelta(days=days_ago), created_by=actor)
            self.stamp(m, created_at=self.at(days_ago, 9))
            for k in range(weeks):
                d = self.today - timedelta(days=days_ago - 7 * k)
                WeeklyResult.objects.create(customer=c, club=club, week_start=d - timedelta(days=d.weekday()), weight=round(78 - 0.7 * k, 1),
                                            waist=round(36 - 0.4 * k, 1), created_by=actor)
            return m

        # ---------------- 3-day trials ----------------
        trial(customer("trial ended yesterday", 6), [3, 2, 1])            # completed yesterday -> ready for CVC
        trial(customer("trial ended today", 5), [2, 1, 0])                # completed today -> ready for CVC
        trial(customer("Day 3 due today", 4), [2, 1])
        trial(customer("Day 2 due today", 3), [1])
        trial(customer("Day 1 done today", 2), [0])                       # Day 2 tomorrow
        trial(customer("trial starts today", 0), [], started_days_ago=0)  # Day 1 due today
        trial(customer("trial missed", 9), [6, 5])                        # last visit 5 days ago
        trial(customer("trial ended 6 days ago", 12), [8, 7, 6])           # still inside the 7-day CVC start window

        # ---------------- CVC ----------------
        m1 = customer("CVC joined yesterday", 10)
        trial(m1, [5, 4, 3])
        cvc(m1, 1)                                                         # weekly check-up due this week
        m2 = customer("CVC member, inviter", 40)
        trial(m2, [38, 37, 36])
        cvc(m2, 35, weeks=4)

        # ---------------- invitation coupons ----------------
        issue(m2, 0)                                                       # issued today, waiting for a friend
        visit(issue(m2, 3), customer("friend, Day 2 due today", 1, source="COUPON"), [1])
        visit(issue(m2, 2), customer("friend, Day 1 today", 0, source="COUPON"), [0])
        visit(issue(m2, 5), customer("friend, Day 2 done today", 1, source="COUPON"), [1, 0])     # ready to start a trial
        issue(m2, 29, expires_in=0)                                        # expires today
        issue(m2, 28, expires_in=1)                                        # expires tomorrow
        issue(m2, 31, expires_in=-1)                                       # expired yesterday
        issue(m2, 4, paused=True)                                          # paused (lost)

        # ---------------- other ways in ----------------
        ext = customer("referred from outside, Day 2 due", 1, source="EXTERNAL", referrer_name="Test referrer", source_note="Another club")
        v = ReferralVisit.objects.create(issue=None, visitor=ext, club=club, coach=coach, inviter_name="Test referrer", note="Another club", created_by=actor)
        self.stamp(v, created_at=self.at(1, 12))
        r = Redemption.objects.create(visit=v, club=club, day=1, created_by=actor)
        self.stamp(r, created_at=self.at(1, 12))
        customer("walk-in, no trial yet", 0)
        customer("other source", 2, source="OTHER", source_note="Instagram (test)")

    # ------------------------------------------------------------------
    def remove(self):
        custs = Customer.objects.filter(notes__contains=TAG)
        ids = list(custs.values_list("id", flat=True))
        batch = PrintBatch.objects.filter(code=BATCH).first()
        if not ids and not batch:
            self.stdout.write("No test data found.")
            return
        with transaction.atomic():
            issues = CouponIssue.objects.filter(Q(customer_id__in=ids) | Q(trial__customer_id__in=ids) | Q(cvc__customer_id__in=ids)
                                                | Q(weekly__customer_id__in=ids) | (Q(unit__batch=batch) if batch else Q(pk__in=[])))
            visits = ReferralVisit.objects.filter(Q(visitor_id__in=ids) | Q(issue__in=issues))
            Redemption.objects.filter(visit__in=visits).delete()
            visits.delete()
            # a real coupon that was given to a test customer goes back to its club's stock
            real_units = list(issues.exclude(unit__batch=batch).values_list("unit_id", flat=True)) if batch else list(issues.values_list("unit_id", flat=True))
            issues.delete()
            CouponUnit.objects.filter(pk__in=real_units).update(status="ALLOCATED")
            WeeklyResult.objects.filter(customer_id__in=ids).delete()
            CvcMembership.objects.filter(customer_id__in=ids).delete()
            Trial.objects.filter(customer_id__in=ids).delete()
            AuditLog.objects.filter(entity="customer", entity_id__in=[str(i) for i in ids]).delete()
            custs.delete()
            Coach.objects.filter(name="Test · Coach", herbalife_id__startswith="TESTCOACH").delete()
            if batch:
                CouponUnit.objects.filter(batch=batch).delete()
                Allocation.objects.filter(batch=batch).delete()
                batch.delete()
        self.stdout.write(self.style.SUCCESS(f"Removed {len(ids)} test customers and the {BATCH} coupons. Real data was not touched."))
