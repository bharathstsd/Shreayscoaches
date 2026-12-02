"""Start with a clean database. Deleted data can't be brought back.

  python manage.py clean_data --level activity      customers, coupons given out, visits, trials, CVC, check-ups, activity log
                                                    (keeps clubs, logins, coaches, print batches and club ranges; issued coupons go back to club stock)
  python manage.py clean_data --level coupons       activity + all print batches and club ranges
  python manage.py clean_data --level everything    all of the above + clubs, coaches and every login except Super Admins

Every level also removes the Demo clubs (seed_sample) and the test data (seed_scenarios).
Add --dry-run to only see the counts, or --yes to skip the "type the level to confirm" question."""
from django.core.management.base import BaseCommand, CommandError
from django.core.management.color import no_style
from django.db import connection, transaction

from core.models import (Allocation, AuditLog, Club, Coach, CouponIssue, CouponUnit, Customer, CvcMembership, PasswordResetRequest,
                         PrintBatch, Redemption, ReferralVisit, Trial, User, WeeklyResult)

ACTIVITY = [Redemption, ReferralVisit, CouponIssue, WeeklyResult, CvcMembership, Trial, Customer, AuditLog, PasswordResetRequest]
LABEL = {Redemption: "Day 1 / Day 2 visits", ReferralVisit: "friend visits", CouponIssue: "coupons given out", WeeklyResult: "weekly check-ups",
         CvcMembership: "CVC memberships", Trial: "3-day trials", Customer: "customers", AuditLog: "activity log entries",
         PasswordResetRequest: "password reset requests", PrintBatch: "print batches", Allocation: "club coupon ranges",
         CouponUnit: "printed coupon numbers", Coach: "coaches", Club: "clubs", User: "logins (not Super Admins)"}


class Command(BaseCommand):
    help = "Delete data to start clean. --level activity | coupons | everything"

    def add_arguments(self, p):
        p.add_argument("--level", choices=["activity", "coupons", "everything"], required=True)
        p.add_argument("--dry-run", action="store_true", help="Only show what would be deleted.")
        p.add_argument("--yes", action="store_true", help="Don't ask for confirmation.")

    def handle(self, level, dry_run, yes, **kw):
        plan = list(ACTIVITY)
        if level in ("coupons", "everything"):
            plan += [Allocation, CouponUnit, PrintBatch]
        if level == "everything":
            plan += [Coach, Club, User]
        demo = Club.objects.filter(name__startswith="Demo · ")
        test_batches = PrintBatch.objects.filter(code__in=["DEMO-01", "TEST-01"])

        self.stdout.write(self.style.WARNING(f"\nclean_data --level {level}: this will permanently delete\n"))
        for m in plan:
            n = self._qs(m).count()
            self.stdout.write(f"  {n:>7}  {LABEL[m]}")
        if level == "activity":
            issued = CouponUnit.objects.filter(status="ISSUED").count()
            self.stdout.write(f"\n  {issued} issued coupon numbers go back to their club's stock.")
            if demo.exists() or test_batches.exists():
                self.stdout.write(f"  Also removed: {demo.count()} Demo club(s) with their logins and coaches, and the test coupon batches.")
        keep = {"activity": "Kept: clubs, logins, coaches, print batches and club coupon ranges.",
                "coupons": "Kept: clubs, logins and coaches.",
                "everything": f"Kept: {User.objects.filter(role='ADMIN', is_active=True).count()} Super Admin login(s)."}[level]
        self.stdout.write(self.style.SUCCESS(f"\n  {keep}\n"))
        if dry_run:
            self.stdout.write("Dry run: nothing was deleted.")
            return
        if not yes:
            ans = input(f'Type "{level}" to delete, anything else to stop: ').strip()
            if ans != level:
                raise CommandError("Stopped. Nothing was deleted.")

        with transaction.atomic():
            for m in ACTIVITY:
                self._qs(m).delete()
            CouponUnit.objects.filter(status="ISSUED").update(status="ALLOCATED")
            # Demo clubs and test batches always go
            test_batches.delete()
            for c in demo:
                users = User.objects.filter(club=c)
                Coach.objects.filter(club=c).delete()
                CouponUnit.objects.filter(club=c).update(status="FREE", club=None, allocation=None)
                Allocation.objects.filter(club=c).delete()
                Club.objects.filter(admin_owner__in=users).update(admin_owner=None)
                users.delete()
                c.delete()
            PrintBatch.objects.filter(code="DEMO-01").delete()
            if level in ("coupons", "everything"):
                PrintBatch.objects.all().delete()        # cascades ranges and coupon numbers
            if level == "everything":
                Coach.objects.all().delete()
                Club.objects.update(admin_owner=None)
                User.objects.exclude(role="ADMIN").delete()
                Club.objects.all().delete()
            # emptied tables start numbering from 1 again
            empty = [m for m in plan + [PrintBatch, Allocation, CouponUnit] if not m.objects.exists()]
            if empty:
                with connection.cursor() as cur:
                    for sql in connection.ops.sequence_reset_sql(no_style(), empty):
                        cur.execute(sql)
        self.stdout.write(self.style.SUCCESS("Done. The database is clean."))

    def _qs(self, m):
        return User.objects.exclude(role="ADMIN") if m is User else m.objects.all()
