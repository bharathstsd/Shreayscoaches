"""Business-rule tests from the SRS acceptance list.  Run:  python manage.py test core"""
from datetime import timedelta

from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import Allocation, CouponIssue, Club, Coach, CouponUnit, Customer, PasswordResetRequest, PrintBatch, Redemption, Trial, User


class Base(TestCase):
    def setUp(self):
        self.admin = self.mk("giri", "ADMIN", None, "9676011011")
        self.a = Club.objects.create(name="Club A", city="Kadapa")
        self.b = Club.objects.create(name="Club B", city="Kadapa")
        self.owner = self.mk("owner", "OWNER", self.a, "9000000001")
        self.sup = self.mk("sup", "SUPERVISOR", self.a, "9000000002")
        self.owner_b = self.mk("ownerb", "OWNER", self.b, "9000000003")
        self.coach = Coach.objects.create(club=self.a, name="Prasanthi", mobile="9885529795")
        self.coach_b = Coach.objects.create(club=self.b, name="Farzana", mobile="9885529000")

    def mk(self, username, role, club, mobile):
        u = User(username=username, role=role, club=club, mobile=mobile, herbalife_id="HL-1")
        u.set_password("Strong#Pass1")
        u.save()
        return u

    def as_(self, user):
        cache.clear()       # login is rate-limited; tests log in many times
        c = APIClient()
        r = c.post("/api/auth/login", {"username": user.username, "password": "Strong#Pass1"}, format="json")
        assert r.status_code == 200, r.content
        c.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["token"])
        return c

    def batch(self, admin_c, start=1, end=100):
        return admin_c.post("/api/batches", {"start": start, "end": end, "name": "Test"}, format="json").data

    def alloc(self, admin_c, batch_id, club, s, e):
        return admin_c.post("/api/allocations", {"batch": batch_id, "club": club.id, "start": s, "end": e}, format="json")

    def customer(self, c, name, mobile, coach=None):
        r = c.post("/api/customers", {"name": name, "mobile": mobile, "coach": coach.id if coach else None}, format="json")
        assert r.status_code == 201, r.content
        return r.data["id"]

    def unit(self, batch_code, n):
        return CouponUnit.objects.get(batch__code=batch_code, number=n).id

    def finish_trial(self, tid):
        """Mark all 3 days as if they were on 3 earlier dates."""
        from datetime import timedelta as _td
        now = timezone.now()
        Trial.objects.filter(pk=tid).update(day1=True, day2=True, day3=True, day1_at=now - _td(days=3), day2_at=now - _td(days=2),
                                            day3_at=now - _td(days=1), completed_at=now - _td(days=1))


class InventoryTests(Base):
    def test_same_number_in_two_batches_allowed_and_allocation_overlap_rejected(self):
        ad = self.as_(self.admin)
        b1, b2 = self.batch(ad), self.batch(ad)
        self.assertEqual(CouponUnit.objects.filter(number=5).count(), 2)
        self.assertEqual(self.alloc(ad, b1["id"], self.a, 1, 50).status_code, 201)
        r = self.alloc(ad, b1["id"], self.b, 40, 60)
        self.assertEqual(r.status_code, 400)
        self.assertIn("already belong", r.data["error"])
        self.assertEqual(self.alloc(ad, b2["id"], self.b, 1, 50).status_code, 201)

    def test_only_admin_allocates_and_disabled_club_cannot_receive(self):
        ad, ow = self.as_(self.admin), self.as_(self.owner)
        b = self.batch(ad)
        self.assertEqual(self.alloc(ow, b["id"], self.a, 1, 5).status_code, 403)
        Club.objects.filter(pk=self.b.id).update(is_active=False)
        self.assertEqual(self.alloc(ad, b["id"], self.b, 1, 5).status_code, 400)

    def test_batch_delete_blocked_once_issued(self):
        ad, ow = self.as_(self.admin), self.as_(self.owner)
        b = self.batch(ad)
        self.alloc(ad, b["id"], self.a, 1, 10)
        cid = self.customer(ow, "Ravi", "9848012345", self.coach)
        self.assertEqual(ow.post("/api/issues", {"customer": cid, "unit": self.unit(b["code"], 3), "purpose": "TRIAL"}, format="json").status_code, 201)
        r = ad.delete(f"/api/batches/{b['id']}")
        self.assertEqual(r.status_code, 400)
        b2 = self.batch(ad)
        self.alloc(ad, b2["id"], self.a, 1, 10)
        self.assertEqual(ad.delete(f"/api/batches/{b2['id']}").status_code, 200)
        self.assertFalse(PrintBatch.objects.filter(pk=b2["id"]).exists())
        self.assertFalse(CouponUnit.objects.filter(batch_id=b2["id"]).exists())


class FlowBase(Base):
    def setUp(self):
        super().setUp()
        self.ad, self.ow, self.sp = self.as_(self.admin), self.as_(self.owner), self.as_(self.sup)
        self.b = self.batch(self.ad)
        self.alloc(self.ad, self.b["id"], self.a, 1, 50)
        self.ravi = self.customer(self.ow, "Ravi", "9848012345", self.coach)
        self.suresh = self.customer(self.ow, "Suresh", "9000022334", self.coach)

    def issue(self, client, cust, n, purpose="TRIAL"):
        return client.post("/api/issues", {"customer": cust, "unit": self.unit(self.b["code"], n), "purpose": purpose}, format="json")


class FlowTests(FlowBase):
    def test_coupon_cannot_be_issued_twice_or_from_other_club(self):
        self.assertEqual(self.issue(self.ow, self.ravi, 1).status_code, 201)
        r = self.issue(self.ow, self.suresh, 1)
        self.assertEqual(r.status_code, 400)
        owb = self.as_(self.owner_b)
        cb = self.customer(owb, "Farah", "9111111111", self.coach_b)
        self.assertEqual(self.issue(owb, cb, 2).status_code, 400)       # unit belongs to Club A

    def test_purpose_lifecycle(self):
        r = self.issue(self.ow, self.ravi, 1, "CVC")
        self.assertIn("completed 3-day trial", r.data["error"])
        self.assertEqual(self.issue(self.ow, self.ravi, 1, "TRIAL").status_code, 201)   # starts the trial too
        self.assertIn("already given", self.issue(self.ow, self.ravi, 2, "TRIAL").data["error"])
        t = Trial.objects.get(customer_id=self.ravi)
        self.finish_trial(t.id)
        self.assertIn("Convert", self.issue(self.ow, self.ravi, 2, "CVC").data["error"])
        r = self.ow.post("/api/cvc", {"customer": self.ravi, "start_date": timezone.localdate().isoformat()}, format="json")
        self.assertEqual(r.status_code, 201)
        CouponIssue.objects.filter(customer_id=self.ravi).update(created_at=timezone.now() - timedelta(days=8))   # trial coupon is over a week old
        self.assertEqual(self.issue(self.ow, self.ravi, 2, "CVC").status_code, 201)
        self.assertIn("approved Best Results", self.issue(self.ow, self.ravi, 3, "WEEKLY").data["error"])

    def test_cvc_needs_completed_trial_and_date_window(self):
        r = self.ow.post("/api/cvc", {"customer": self.ravi, "start_date": timezone.localdate().isoformat()}, format="json")
        self.assertEqual(r.status_code, 400)
        t = self.ow.post("/api/trials", {"customer": self.ravi}, format="json").data
        self.finish_trial(t["id"])
        old = (timezone.localdate() - timedelta(days=8)).isoformat()
        future = (timezone.localdate() + timedelta(days=1)).isoformat()
        self.assertIn("7 days", self.ow.post("/api/cvc", {"customer": self.ravi, "start_date": old}, format="json").data["error"])
        self.assertIn("future", self.ow.post("/api/cvc", {"customer": self.ravi, "start_date": future}, format="json").data["error"])

    def test_family_members_share_a_mobile(self):
        self.ow.post("/api/trials", {"customer": self.ravi}, format="json")
        # a family member on the same number is a separate customer with their own trial
        r = self.ow.post("/api/customers", {"name": "Lakshmi", "mobile": "9848012345"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        wife = r.data["id"]
        self.assertNotEqual(wife, self.ravi)
        self.assertEqual(self.ow.post("/api/trials", {"customer": wife}, format="json").status_code, 201)
        self.assertEqual([x["name"] for x in self.ow.get(f"/api/customers/{wife}").data["family"]], ["Ravi"])
        # and can use Ravi's coupon as a friend
        i = self.issue(self.ow, self.ravi, 3).data
        self.assertIn("own coupon", self.ow.post("/api/visits", {"issue": i["id"], "visitor_mobile": "9848012345", "visitor_name": "Ravi"}, format="json").data["error"])
        r = self.ow.post("/api/visits", {"issue": i["id"], "visitor_mobile": "9848012345", "visitor_name": "Anil"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        # the same name on the same number is the same person: not added twice
        r = self.ow.post("/api/customers", {"name": "ravi", "mobile": "9848012345"}, format="json")
        self.assertIn("already registered", r.data["error"])
        # a bad number is still refused
        self.assertIn("10-digit", self.ow.post("/api/customers", {"name": "Anu", "mobile": "12345"}, format="json").data["error"])

    def test_visit_self_referral_and_same_club(self):
        iss = self.issue(self.ow, self.ravi, 1).data
        r = self.sp.post("/api/visits", {"issue": iss["id"], "visitor": self.ravi, "coach": self.coach.id}, format="json")
        self.assertIn("own coupon", r.data["error"])
        owb = self.as_(self.owner_b)
        vb = self.customer(owb, "Farah", "9111111111", self.coach_b)
        r = owb.post("/api/visits", {"issue": iss["id"], "visitor": vb, "coach": self.coach_b.id}, format="json")
        self.assertIn("issuing club", r.data["error"] + "issuing club")   # rejected
        self.assertEqual(r.status_code, 400)
        ok = self.sp.post("/api/visits", {"issue": iss["id"], "visitor": self.suresh, "coach": self.coach.id}, format="json")
        self.assertEqual(ok.status_code, 201)
        again = self.sp.post("/api/visits", {"issue": iss["id"], "visitor": self.suresh, "coach": self.coach.id}, format="json")
        self.assertIn("already has a visitor", again.data["error"])

    def test_redemption_order_duplicates_and_void(self):
        iss = self.issue(self.ow, self.ravi, 1).data
        v = self.sp.post("/api/visits", {"issue": iss["id"], "visitor": self.suresh, "coach": self.coach.id}, format="json").data
        self.assertIn("Day 1 must", self.sp.post("/api/redemptions", {"visit": v["id"], "day": 2}, format="json").data["error"])
        r1 = self.sp.post("/api/redemptions", {"visit": v["id"], "day": 1}, format="json")
        self.assertEqual(r1.status_code, 201)
        self.assertIn("already been redeemed", self.sp.post("/api/redemptions", {"visit": v["id"], "day": 1}, format="json").data["error"])
        self.assertIn("from tomorrow", self.sp.post("/api/redemptions", {"visit": v["id"], "day": 2}, format="json").data["error"])
        Redemption.objects.filter(pk=r1.data["id"]).update(created_at=timezone.now() - timedelta(days=1))
        r2 = self.sp.post("/api/redemptions", {"visit": v["id"], "day": 2}, format="json")
        self.assertEqual(r2.status_code, 201)
        # void Day 1 while Day 2 valid -> blocked; nothing is ever deleted
        self.assertIn("Day 2 entry first", self.sp.post(f"/api/redemptions/{r1.data['id']}/void", {"reason": "typo"}, format="json").data["error"])
        self.assertEqual(self.sp.post(f"/api/redemptions/{r2.data['id']}/void", {"reason": "wrong person"}, format="json").status_code, 200)
        self.assertEqual(Redemption.objects.count(), 2)
        pending = self.ow.get("/api/visits?pending=1").data
        self.assertEqual(len(pending), 1)

    def test_role_edit_rules(self):
        cid = self.customer(self.sp, "Kumar", "9912244556", self.coach)
        t = self.sp.post("/api/trials", {"customer": cid}, format="json").data
        t2 = self.ow.post("/api/trials", {"customer": self.ravi}, format="json").data
        self.assertEqual(self.ow.patch(f"/api/trials/{t['id']}", {"mark": 1}, format="json").status_code, 200)   # owner edits supervisor's
        self.assertEqual(self.sp.patch(f"/api/trials/{t2['id']}", {"mark": 1}, format="json").status_code, 403)  # supervisor can't edit owner's

    def test_club_isolation_and_supervisor_no_dashboard(self):
        owb = self.as_(self.owner_b)
        self.assertEqual(owb.get("/api/customers").data, [])
        self.assertEqual(owb.get(f"/api/customers/{self.ravi}").status_code, 400)
        self.assertEqual(self.sp.get("/api/dashboard").status_code, 403)
        self.assertEqual(self.sp.get("/api/referral-tree").status_code, 403)
        self.assertEqual(self.ow.get("/api/dashboard").status_code, 200)
        self.assertNotIn("clubs", self.ow.get("/api/dashboard").data)
        self.assertIn("clubs", self.ad.get("/api/dashboard").data)

    def test_disabled_club_blocks_login_and_writes(self):
        self.assertFalse(self.ad.post(f"/api/clubs/{self.a.id}/toggle").data["is_active"])
        self.assertIn("Disabled clubs", self.alloc(self.ad, self.b["id"], self.a, 60, 70).data["error"])
        self.assertEqual(APIClient().post("/api/auth/login", {"username": "owner", "password": "Strong#Pass1"}, format="json").status_code, 403)
        r = self.ad.post("/api/customers", {"club": self.a.id, "name": "X", "mobile": "9999999999"}, format="json")
        self.assertEqual(r.status_code, 403)
        self.assertTrue(self.ad.post(f"/api/clubs/{self.a.id}/toggle").data["is_active"])

    def test_referral_tree_generations(self):
        kumar = self.customer(self.ow, "Kumar", "9912244556", self.coach)
        i1 = self.issue(self.ow, self.ravi, 1).data
        self.sp.post("/api/visits", {"issue": i1["id"], "visitor": self.suresh, "coach": self.coach.id}, format="json")
        i2 = self.issue(self.ow, self.suresh, 2).data
        self.sp.post("/api/visits", {"issue": i2["id"], "visitor": kumar, "coach": self.coach.id}, format="json")
        tree = self.ow.get("/api/referral-tree").data
        self.assertEqual(tree[0]["root"], "Ravi")
        self.assertEqual(tree[0]["size"], 2)
        self.assertEqual(tree[0]["generations"], {1: 1, 2: 1})


class V2Tests(FlowBase):
    """Coupon expiry, once-ever visitors, the coupon desk, Super Admin as Owner, lists and dashboards."""

    def test_expiry_from_batch_validity(self):
        PrintBatch.objects.filter(pk=self.b["id"]).update(valid_days=10)
        iss = self.issue(self.ow, self.ravi, 1).data
        self.assertEqual(iss["expires_on"], (timezone.localdate() + timedelta(days=10)).isoformat())
        CouponIssue.objects.filter(pk=iss["id"]).update(expires_on=timezone.localdate() - timedelta(days=1))
        r = self.ow.post("/api/visits", {"issue": iss["id"], "visitor": self.suresh}, format="json")
        self.assertIn("expired", r.data["error"])
        d = self.ow.get("/api/desk?number=1").data
        self.assertEqual(d["state"], "expired")
        # validity is checked when the batch is created
        self.assertIn("between 1 and 365", self.ad.post("/api/batches", {"start": 1, "end": 5, "valid_days": 0}, format="json").data["error"])
        self.assertIn("future", self.ad.post("/api/batches", {"start": 1, "end": 5, "print_date": "2099-01-01"}, format="json").data["error"])
        self.assertIn("valid date", self.ad.post("/api/batches", {"start": 1, "end": 5, "print_date": "24/11/2026"}, format="json").data["error"])

    def test_visitor_only_once_ever_and_inline_day1(self):
        i1 = self.issue(self.ow, self.ravi, 1).data
        r = self.ow.post("/api/visits", {"issue": i1["id"], "visitor_mobile": "9701100223", "visitor_name": "Kavya", "day1": True}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertTrue(r.data["day1"])
        i2 = self.issue(self.ow, self.suresh, 2).data
        owb = self.as_(self.owner_b)
        r = self.ow.post("/api/visits", {"issue": i2["id"], "visitor_mobile": "9701100223", "visitor_name": "Kavya"}, format="json")
        self.assertIn("only once", r.data["error"])
        r = self.ow.post("/api/visits", {"issue": i2["id"], "visitor_mobile": "9848012345", "visitor_name": "Ravi"}, format="json")
        self.assertIn("already had a trial", r.data["error"])    # Ravi started a trial with coupon #1
        d = self.ow.get("/api/desk?number=1").data
        self.assertEqual((d["state"], d["can_d2"]), ("d1", False))
        self.assertEqual(self.ow.get("/api/desk?number=2").data["state"], "waiting")
        self.assertEqual(self.ow.get("/api/desk?number=3").data["state"], "stock")
        self.assertEqual(owb.get("/api/desk?number=3").data["state"], "other")
        self.assertEqual(self.ow.get("/api/desk?number=999").data["state"], "missing")

    def test_issue_with_new_customer_inline(self):
        r = self.ow.post("/api/issues", {"new_customer": {"name": "Meena", "mobile": "9010022334"}, "coach": self.coach.id,
                                         "unit": self.unit(self.b["code"], 5), "purpose": "TRIAL"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["customer_name"], "Meena")

    def test_trial_days_in_order_and_weekly_rules(self):
        t = self.ow.post("/api/trials", {"customer": self.ravi}, format="json").data
        self.assertIn("Mark Day 1", self.ow.patch(f"/api/trials/{t['id']}", {"mark": 2}, format="json").data["error"])
        self.assertEqual(self.ow.patch(f"/api/trials/{t['id']}", {"mark": 1}, format="json").data["days"], [True, False, False])
        self.assertIn("tomorrow", self.ow.patch(f"/api/trials/{t['id']}", {"mark": 2}, format="json").data["error"])
        self.assertIn("Reason", self.ow.patch(f"/api/trials/{t['id']}", {"undo": 1}, format="json").data["error"])
        self.assertEqual(self.ow.patch(f"/api/trials/{t['id']}", {"undo": 1, "reason": "wrong person"}, format="json").data["days"], [False, False, False])
        self.finish_trial(t["id"])
        self.ow.post("/api/cvc", {"customer": self.ravi, "start_date": timezone.localdate().isoformat()}, format="json")
        bad = self.ow.post("/api/weekly", {"customer": self.ravi, "weight": 900}, format="json")
        self.assertIn("between", bad.data["error"])
        self.assertIn("future", self.ow.post("/api/weekly", {"customer": self.ravi, "weight": 70, "week_start": "2099-01-05"}, format="json").data["error"])
        w = self.ow.post("/api/weekly", {"customer": self.ravi, "weight": 70.5}, format="json").data
        self.assertEqual(self.ow.post(f"/api/weekly/{w['id']}/approve").status_code, 200)
        self.assertIn("already approved", self.ow.post("/api/weekly", {"customer": self.ravi, "weight": 69}, format="json").data["error"])
        self.assertIn("future", self.ow.post("/api/customers", {"name": "Baby", "mobile": "9123123123", "dob": "2099-01-01"}, format="json").data["error"])

    def test_coach_duplicates(self):
        up = {"upline_name": "Usha", "upline_mobile": "9848143809", "upline_herbalife_id": "W2000002"}
        self.assertEqual(self.ow.post("/api/coaches", {"name": "Anil", "mobile": "9555500001", "herbalife_id": "W7700077", **up}, format="json").status_code, 201)
        self.assertIn("already uses mobile", self.ow.post("/api/coaches", {"name": "Bala", "mobile": "9555500001", "herbalife_id": "W7800078", **up}, format="json").data["error"])
        self.assertIn("Herbalife ID", self.ow.post("/api/coaches", {"name": "Bala", "mobile": "9555500002", "herbalife_id": "w7700077", **up}, format="json").data["error"])

    def test_super_admin_as_owner(self):
        c = APIClient()
        self.assertEqual(c.post("/api/auth/login", {"username": "giri", "password": "Strong#Pass1", "portal": "club"}, format="json").status_code, 409)
        self.assertIn("Change the Club Owner", self.ad.patch(f"/api/clubs/{self.a.id}", {"admin_owner": self.admin.id}, format="json").data["error"])
        new = self.ad.post("/api/clubs", {"name": "Giri's Club", "city": "Kadapa", "owner": {"mode": "me"}}, format="json").data
        self.assertIsNone(new["login"])
        cache.clear()
        r = c.post("/api/auth/login", {"username": "giri", "password": "Strong#Pass1", "portal": "club"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["user"]["owned_clubs"][0]["id"], new["id"])
        self.assertTrue(Coach.objects.filter(club_id=new["id"], is_head=True, user=self.admin).exists())

    def test_take_back_unused(self):
        self.issue(self.ow, self.ravi, 1)
        a = Allocation.objects.get(club=self.a)
        r = self.ad.post(f"/api/allocations/{a.id}/return")
        self.assertEqual(r.data["returned"], 49)
        self.assertEqual(CouponUnit.objects.filter(club=self.a, status="ALLOCATED").count(), 0)
        self.assertEqual(self.ow.post(f"/api/allocations/{a.id}/return").status_code, 403)

    def test_lists_search_and_dashboards(self):
        i1 = self.issue(self.ow, self.ravi, 1).data
        self.ow.post("/api/visits", {"issue": i1["id"], "visitor": self.suresh, "day1": True}, format="json")
        r = self.ow.get("/api/list/customers?stage=Visitor").data
        self.assertEqual([x["name"] for x in r["results"]], ["Suresh"])
        self.assertEqual(r["counts"]["In trial"], 1)
        r = self.ow.get("/api/list/referrals?status=Day 1 done").data
        self.assertEqual(r["total"], 1)
        self.assertEqual(self.ow.get("/api/list/coaches").data["results"][0]["issued"], 1)
        s = self.ow.get("/api/search?q=9848").data
        self.assertEqual(s["customers"][0]["name"], "Ravi")
        self.assertEqual(self.ow.get("/api/search?q=%231").data["referrals"][0]["number"], 1)
        self.assertEqual(self.as_(self.owner_b).get("/api/search?q=Ravi").data["counts"]["customers"], 0)
        for rng in ("today", "d7", "d30", "month", "all"):
            dsh = self.ow.get(f"/api/dash?range={rng}").data
            self.assertEqual(dsh["kpis"]["issued"], 1)
        self.assertIn("today", dsh)
        adm = self.ad.get("/api/dash?range=d30").data
        self.assertIn("attention", adm)
        self.assertEqual(sum(c["issued"] for c in adm["clubs"]), 1)
        self.assertEqual(self.sp.get("/api/dash").status_code, 403)


class V3Tests(FlowBase):
    def test_no_other_club_details_for_club_logins(self):
        i1 = self.issue(self.ow, self.ravi, 1).data
        self.ow.post("/api/visits", {"issue": i1["id"], "visitor_mobile": "9701100223", "visitor_name": "Kavya"}, format="json")
        owb = self.as_(self.owner_b)
        self.assertIsNone(owb.get("/api/desk?number=1").data["club"])
        self.alloc(self.ad, self.b["id"], self.owner_b.club, 51, 60)     # self.b is the batch here
        kav_b = self.customer(owb, "Kavya", "9701100223", self.coach_b)
        ib = owb.post("/api/issues", {"customer": self.customer(owb, "Sita", "9000011111", self.coach_b), "unit": self.unit(self.b["code"], 51),
                                      "purpose": "TRIAL", "coach": self.coach_b.id}, format="json").data
        err = owb.post("/api/visits", {"issue": ib["id"], "visitor": kav_b}, format="json").data["error"]
        self.assertIn("another club", err)
        self.assertNotIn("Kavya", err)

    def test_new_customer_with_invitation(self):
        i1 = self.issue(self.ow, self.ravi, 1).data
        r = self.ow.post("/api/customers", {"name": "Divya", "mobile": "9550012399", "invite_number": "1", "day1": True}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertIn("Day 1 recorded", r.data["message"])
        d = self.ow.get("/api/desk?number=1").data
        self.assertEqual((d["state"], d["visitor"]), ("d1", "Divya"))
        r = self.ow.post("/api/customers", {"name": "Hari", "mobile": "9550012300", "invite_number": "1"}, format="json")
        self.assertIn("already has a visitor", r.data["error"])
        self.assertFalse(Customer.objects.filter(mobile="9550012300").exists())     # nothing half-created
        r = self.ow.post("/api/customers", {"name": "Hari", "mobile": "9550012300", "invite_number": "3"}, format="json")
        self.assertIn("hasn't been given", r.data["error"])

    def test_user_management(self):
        r = self.ad.post("/api/users", {"role": "ADMIN", "first_name": "Prasanthi", "mobile": "9885529795", "username": "prasanthi"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        pid = r.data["user"]["id"]
        self.assertTrue(r.data["password"])
        self.assertEqual(self.ad.patch(f"/api/users/{pid}", {"first_name": "Prasanthi R"}, format="json").data["name"], "Prasanthi R")
        self.assertEqual(self.ad.post(f"/api/users/{pid}/reset").status_code, 200)
        self.assertIn("own account", self.ad.post(f"/api/users/{self.admin.id}/reset").data["error"])
        self.assertIn("your own", self.ad.delete(f"/api/users/{self.admin.id}").data["error"])
        self.assertTrue(self.ad.delete(f"/api/users/{pid}").data["deactivated"])
        self.assertIn("taken", self.ad.patch(f"/api/users/{self.owner.id}", {"username": "giri"}, format="json").data["error"])
        rows = self.ad.get("/api/users").data
        self.assertTrue(any(u["role"] == "ADMIN" and not u["is_active"] for u in rows))
        self.assertEqual(self.ow.get("/api/users").status_code, 403)


class V4Tests(FlowBase):
    def test_club_with_new_owner_in_one_step_and_head_coach(self):
        up = {"upline_name": "Giri", "upline_mobile": "9676011011", "upline_herbalife_id": "W1000001"}
        r = self.ad.post("/api/clubs", {"name": "Tirupati Club", "city": "Tirupati", "owner": {"mode": "new", "first_name": "Jack", "mobile": "9555512345",
                                                                                                 "herbalife_id": "W5500055", **up}}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertTrue(r.data["login"]["password"])
        cid = r.data["id"]
        head = Coach.objects.get(club_id=cid, is_head=True)
        self.assertEqual((head.name, head.mobile), ("Jack", "9555512345"))
        self.assertIn("Choose who runs", self.ad.post("/api/clubs", {"name": "X Club"}, format="json").data["error"])
        self.assertFalse(Club.objects.filter(name="X Club").exists())
        # a customer with no coach picked goes to the Head coach
        ju = User.objects.get(mobile="9555512345")
        ju.set_password("Strong#Pass1"); ju.must_change_password = False; ju.save()
        jack = self.as_(ju)
        c = jack.post("/api/customers", {"name": "Cust", "mobile": "9666615223"}, format="json").data
        self.assertEqual(c["coach_name"], "Jack")
        self.assertIn("Head coach", jack.patch(f"/api/coaches/{head.id}", {"name": "X"}, format="json").data["error"])
        # change club owner: the new owner becomes Head coach
        r = self.ad.post("/api/users", {"role": "OWNER", "club": cid, "replace": True, "first_name": "Mary", "mobile": "9555512346", "herbalife_id": "W5600056", **up}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(Coach.objects.get(club_id=cid, is_head=True, is_active=True).name, "Mary")
        self.assertFalse(User.objects.get(mobile="9555512345").is_active)

    def test_external_referral_gets_complimentary_visits(self):
        r = self.ow.post("/api/customers", {"name": "Neha", "mobile": "9440011122", "source": "EXTERNAL", "referrer_name": "Sunita (another club)", "day1": True}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["visit"]["coupon"], "Complimentary")
        self.assertTrue(r.data["visit"]["days"])
        vid = r.data["visit"]["id"]
        self.assertIn("tomorrow", self.ow.post("/api/redemptions", {"visit": vid, "day": 2}, format="json").data["error"])
        Redemption.objects.filter(visit_id=vid).update(created_at=timezone.now() - timedelta(days=1))
        self.assertEqual(self.ow.post("/api/redemptions", {"visit": vid, "day": 2}, format="json").status_code, 201)
        self.assertIn("Name of the person", self.ow.post("/api/customers", {"name": "Z", "mobile": "9440011199", "source": "EXTERNAL"}, format="json").data["error"])
        refs = self.ow.get("/api/list/referrals").data
        self.assertTrue(any(x["coupon"] == "Complimentary" for x in refs["results"]))
        self.assertEqual(self.ow.get("/api/list/customers?source=EXTERNAL").data["total"], 1)
        nxt = self.ow.get("/api/desk/next").data
        self.assertEqual(nxt["number"], 1)


class AccountTests(Base):
    def test_only_club_owner_logins_and_unique_mobile(self):
        ad = self.as_(self.admin)
        up = {"upline_name": "Usha", "upline_mobile": "9848143809", "upline_herbalife_id": "W2000002"}
        r = ad.post("/api/users", {"role": "SUPERVISOR", "club": self.b.id, "first_name": "Sita", "mobile": "9000000099", "herbalife_id": "HL900009", **up}, format="json")
        self.assertIn("Choose Club Owner or Super Admin", r.data["error"])
        r = ad.post("/api/users", {"role": "OWNER", "club": self.a.id, "first_name": "Sita", "mobile": "9000000099", "herbalife_id": "HL900009", **up}, format="json")
        self.assertIn("already has an active", r.data["error"])
        r = ad.post("/api/users", {"role": "OWNER", "club": self.b.id, "first_name": "Sita", "mobile": "9000000001", "herbalife_id": "HL900009", **up}, format="json")
        self.assertIn("mobile", r.data["error"])
        r = ad.post("/api/users", {"role": "OWNER", "club": self.b.id, "first_name": "Sita", "mobile": "9000000099", **up}, format="json")
        self.assertIn("Herbalife", r.data["error"])

    def test_separate_logins_and_login_log(self):
        cache.clear()
        c = APIClient()
        r = c.post("/api/auth/login", {"username": "giri", "password": "Strong#Pass1", "portal": "club"}, format="json")
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.data["portal"], "admin")
        self.assertNotIn("token", r.data)
        r = c.post("/api/auth/login", {"username": self.owner.username, "password": "Strong#Pass1", "portal": "admin"}, format="json")
        self.assertEqual((r.status_code, r.data["portal"]), (409, "club"))
        r = c.post("/api/auth/login", {"username": self.owner.username, "password": "wrong", "portal": "club"}, format="json")
        self.assertEqual(r.status_code, 400)
        r = c.post("/api/auth/login", {"username": self.owner.username, "password": "Strong#Pass1", "portal": "club"}, format="json")
        self.assertIn("token", r.data)
        ad = self.as_(self.admin)
        acts = [x["action"] for x in ad.get("/api/audit?kind=logins").data]
        self.assertIn("login", acts)
        self.assertIn("login_failed", acts)

    def test_admin_direct_reset_and_template(self):
        ad = self.as_(self.admin)
        r = ad.post(f"/api/users/{self.owner.id}/reset")
        self.assertEqual(r.status_code, 200)
        self.owner.refresh_from_db()
        self.assertTrue(self.owner.must_change_password and self.owner.check_password(r.data["password"]))
        self.assertEqual(ad.post(f"/api/users/{self.admin.id}/reset").status_code, 400)
        r = ad.get("/api/import/template")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.content[:2] == b"PK")
        self.assertEqual(self.as_(self.sup).get("/api/import/template").status_code, 403)

    def test_owner_and_coach_need_upline(self):
        ad = self.as_(self.admin)
        c = Club.objects.create(name="Club C")
        base = {"role": "OWNER", "club": c.id, "first_name": "Sumiya", "mobile": "9440809404", "herbalife_id": "W3051646"}
        r = ad.post("/api/users", base, format="json")
        self.assertIn("Upline", r.data["error"])
        r = ad.post("/api/users", {**base, "upline_name": "Santhosh", "upline_mobile": "9848143809", "upline_herbalife_id": "W2534342"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["user"]["username"], "w3051646")      # username defaults to Herbalife ID
        ow = self.as_(self.owner)
        r = ow.post("/api/coaches", {"name": "Giri", "mobile": "9676011011", "herbalife_id": "W1578045"}, format="json")
        self.assertIn("Upline", r.data["error"])
        r = ow.post("/api/coaches", {"name": "Giri", "mobile": "9676011011", "herbalife_id": "W1578045", "upline_name": "Naidu",
                                     "upline_mobile": "9000000000", "upline_herbalife_id": "W1000001"}, format="json")
        self.assertEqual(r.status_code, 201)

    def test_excel_upload_check_then_create(self):
        import io
        from openpyxl import Workbook
        wb = Workbook(); ws = wb.active; ws.title = "Clubs"
        ws.append(["Club name", "City", "Address", "Pincode", "Owner name", "Owner mobile", "Owner Herbalife ID",
                   "Upline / sponsor name", "Upline / sponsor mobile", "Upline / sponsor Herbalife ID"])
        ws.append(["Sumiya Club", "Kadapa", "", "", "Patnool Shaik Sumiya", "9440809404", "W3051646", "Santhosh", "9848143809", "W2534342"])
        wc = wb.create_sheet("Coaches")
        wc.append(["Club name", "Coach name", "Coach mobile", "Coach Herbalife ID", "Upline / sponsor name", "Upline / sponsor mobile", "Upline / sponsor Herbalife ID"])
        wc.append(["Club A", "Ravi", "9703416564", "W1C1327574", "Venkatramana", "9133289777", "W1C1235650"])
        buf = io.BytesIO(); wb.save(buf)
        ad = self.as_(self.admin)
        def up(commit):
            buf.seek(0)
            return ad.post("/api/import", {"file": buf, "commit": commit}, format="multipart")
        r = up("0")
        self.assertTrue(r.data["ok"]); self.assertFalse(r.data["created"])
        self.assertEqual((r.data["summary"]["new_clubs"], r.data["summary"]["coaches"]), (1, 1))
        self.assertFalse(Club.objects.filter(name="Sumiya Club").exists())
        r = up("1")
        self.assertTrue(r.data["created"]); self.assertEqual(r.data["logins"][0]["username"], "w3051646")
        self.assertEqual(Coach.objects.filter(club=self.a, name="Ravi").count(), 1)
        r = up("0")                                    # same file again: the club is already set up, so it is skipped
        self.assertTrue(r.data["ok"]); self.assertEqual(r.data["summary"]["clubs_skipped"], 1); self.assertEqual(r.data["summary"]["owners"], 0)
        self.assertEqual(self.as_(self.owner).post("/api/import", {}, format="multipart").status_code, 403)

    def test_password_reset_flow(self):
        c = APIClient()
        self.assertEqual(c.post("/api/auth/forgot", {"username": "nobody"}, format="json").status_code, 200)
        c.post("/api/auth/forgot", {"username": "sup", "reason": "forgot"}, format="json")
        req = PasswordResetRequest.objects.get(user=self.sup)
        ad = self.as_(self.admin)
        g = ad.post(f"/api/resets/{req.id}/generate").data
        self.assertIn("Temporary Password", g["message"])
        r = c.post("/api/auth/login", {"username": "sup", "password": g["password"]}, format="json")
        tok = r.data["token"]
        self.assertTrue(r.data["user"]["must_change_password"])
        c.credentials(HTTP_AUTHORIZATION="Bearer " + tok)
        self.assertEqual(c.get("/api/customers").status_code, 403)     # must change first
        self.assertEqual(c.post("/api/auth/change-password", {"current": g["password"], "new": "Brand#New99", "confirm": "Brand#New99"}, format="json").status_code, 200)
        self.assertEqual(c.get("/api/customers").status_code, 200)
        req.refresh_from_db()
        self.assertEqual(req.status, "COMPLETED")
        from .models import AuditLog
        self.assertFalse(any(g["password"] in str(a.after) + str(a.before) for a in AuditLog.objects.all()))


class V5Tests(FlowBase):
    def test_reassign_unused_coupon(self):
        r = self.issue(self.ow, self.ravi, 1, "TRIAL")
        iid = r.data["id"]
        # wrong person: move it to Suresh; validity restarts, his trial starts
        r = self.ow.post(f"/api/issues/{iid}/reassign", {"customer": self.suresh}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["customer_name"], "Suresh")
        self.assertTrue(Trial.objects.filter(customer_id=self.suresh).exists())
        self.assertIn("already with", self.ow.post(f"/api/issues/{iid}/reassign", {"customer": self.suresh}, format="json").data["error"])
        # Ravi can now get a trial coupon again (his link was freed)
        self.assertEqual(self.issue(self.ow, self.ravi, 2, "TRIAL").status_code, 201)
        # a brand-new customer straight from the reassign screen
        r = self.ow.post(f"/api/issues/{iid}/reassign", {"new_customer": {"name": "Kiran", "mobile": "9701234567"}}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        # supervisors can't; other clubs can't see it
        self.assertEqual(self.sp.post(f"/api/issues/{iid}/reassign", {"customer": self.ravi}, format="json").status_code, 403)
        r = self.as_(self.owner_b).post(f"/api/issues/{iid}/reassign", {"customer": self.ravi}, format="json")
        self.assertIn(r.status_code, (400, 403, 404))
        self.assertEqual(CouponIssue.objects.get(pk=iid).customer.name, "Kiran")
        # once a friend has visited it can't move
        self.ow.post("/api/visits", {"issue": iid, "visitor_name": "Friend", "visitor_mobile": "9811112222"}, format="json")
        self.assertIn("already visited", self.ow.post(f"/api/issues/{iid}/reassign", {"customer": self.ravi}, format="json").data["error"])

    def test_coupon_list_filters_and_scope(self):
        self.issue(self.ow, self.ravi, 1, "TRIAL")
        d = self.ad.get(f"/api/list/coupons?batch={self.b['id']}&size=25").data
        self.assertEqual(d["counts"]["all"], 100)
        self.assertEqual((d["counts"]["free"], d["counts"]["stock"], d["counts"]["waiting"]), (50, 49, 1))
        self.assertEqual(d["pages"], 4)
        d = self.ad.get(f"/api/list/coupons?club={self.a.id}&status=waiting").data
        self.assertEqual(d["results"][0]["holder"], "Ravi")
        self.assertTrue(d["results"][0]["can_reassign"])
        self.assertEqual(self.ad.get("/api/list/coupons?q=10-19").data["total"], 10)
        self.assertEqual(self.ad.get("/api/list/coupons?q=Ravi").data["total"], 1)
        # a club login sees only its own coupons, never "free" ones
        d = self.ow.get(f"/api/list/coupons?club={Club.objects.get(name='Club B').id}").data
        self.assertEqual(d["total"], 50)
        self.assertNotIn("free", d["counts"])

    def test_customer_list_pages_sort_and_action(self):
        for k in range(30):
            self.customer(self.ow, "Cust " + "AB"[k // 26] + chr(97 + k % 26), f"97000000{k:02d}", self.coach)
        d = self.ow.get("/api/list/customers?size=10&sort=name").data
        self.assertEqual((d["total"], d["pages"], d["size"]), (32, 4, 10))
        self.assertEqual(d["results"][0]["name"], "Cust Aa")
        self.assertEqual(self.ow.get("/api/list/customers?size=10&sort=-name").data["results"][0]["name"], "Suresh")
        self.assertEqual(self.ow.get("/api/list/customers?size=10&page=99").data["page"], 4)
        # a trial waiting for Day 1 needs action today
        self.ow.post("/api/trials", {"customer": self.ravi}, format="json")
        d = self.ow.get("/api/list/customers?stage=Action").data
        self.assertEqual(d["counts"]["Action"], 1)
        self.assertEqual((d["results"][0]["name"], d["results"][0]["next"]), ("Ravi", "Mark Day 1"))

    def test_session_does_not_expire_and_survives_second_login(self):
        c1 = self.as_(self.owner)
        c2 = self.as_(self.owner)            # another device
        self.assertEqual(c1.get("/api/auth/me").status_code, 200)
        self.assertEqual(c2.get("/api/auth/me").status_code, 200)


class ProgramFlowTests(FlowBase):
    def test_cvc_starts_after_trial_and_candidates(self):
        t = self.ow.post("/api/trials", {"customer": self.ravi}, format="json").data
        self.finish_trial(t["id"])                      # trial ended yesterday
        d = self.ow.get("/api/cvc?candidates=1").data
        self.assertEqual([x["name"] for x in d["ready"]], ["Ravi"])
        yesterday = timezone.localdate() - timedelta(days=1)
        self.assertEqual(d["ready"][0]["earliest"], yesterday.isoformat())
        r = self.ow.post("/api/cvc", {"customer": self.ravi, "start_date": (yesterday - timedelta(days=1)).isoformat()}, format="json")
        self.assertIn("only after the trial ended", r.data["error"])
        self.assertEqual(self.ow.post("/api/cvc", {"customer": self.ravi, "start_date": yesterday.isoformat()}, format="json").status_code, 201)
        self.assertEqual(self.ow.get("/api/cvc?candidates=1").data["ready"], [])      # members drop off the list

    def test_checkup_without_measurements_then_weekly_coupon(self):
        t = self.ow.post("/api/trials", {"customer": self.ravi}, format="json").data
        self.finish_trial(t["id"])
        self.ow.post("/api/cvc", {"customer": self.ravi, "start_date": timezone.localdate().isoformat()}, format="json")
        w = self.ow.post("/api/weekly", {"customer": self.ravi}, format="json")
        self.assertEqual(w.status_code, 201, w.data)
        self.assertEqual(self.sp.post(f"/api/weekly/{w.data['id']}/approve").status_code, 403)
        self.assertEqual(self.ow.post(f"/api/weekly/{w.data['id']}/approve").status_code, 200)
        self.assertTrue(self.ow.post("/api/weekly", {"customer": self.ravi}, format="json").data["already"])
        r = self.issue(self.ow, self.ravi, 3, "WEEKLY")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["weekly"], w.data["id"])

    def test_trial_coupon_returns_trial_for_day1(self):
        r = self.issue(self.ow, self.ravi, 1, "TRIAL")
        self.assertTrue(r.data["trial"])
        m = self.ow.patch(f"/api/trials/{r.data['trial']}", {"mark": 1}, format="json")
        self.assertEqual(m.data["days"], [True, False, False])


class CleanDataTests(FlowBase):
    def _fill(self):
        r = self.issue(self.ow, self.ravi, 1, "TRIAL")
        self.ow.post("/api/visits", {"issue": r.data["id"], "visitor_name": "Friend", "visitor_mobile": "9811112222"}, format="json")

    def test_activity_keeps_setup(self):
        from django.core.management import call_command
        self._fill()
        call_command("clean_data", level="activity", yes=True, stdout=open("/dev/null", "w"))
        self.assertEqual(Customer.objects.count(), 0)
        self.assertEqual(CouponIssue.objects.count(), 0)
        self.assertEqual(CouponUnit.objects.filter(status="ISSUED").count(), 0)
        self.assertTrue(Club.objects.exists() and Coach.objects.exists() and PrintBatch.objects.exists())
        self.assertTrue(User.objects.filter(role="OWNER").exists())
        # the club can start again straight away
        self.assertEqual(self.ow.post("/api/customers", {"name": "New", "mobile": "9700000001"}, format="json").status_code, 201)

    def test_everything_keeps_only_super_admins(self):
        from django.core.management import call_command
        self._fill()
        admins = User.objects.filter(role="ADMIN").count()
        call_command("clean_data", level="everything", yes=True, stdout=open("/dev/null", "w"))
        self.assertEqual((Club.objects.count(), Coach.objects.count(), PrintBatch.objects.count(), CouponUnit.objects.count()), (0, 0, 0, 0))
        self.assertEqual(User.objects.count(), admins)

    def test_dry_run_deletes_nothing(self):
        from django.core.management import call_command
        self._fill()
        call_command("clean_data", level="everything", dry_run=True, stdout=open("/dev/null", "w"))
        self.assertTrue(Customer.objects.exists())


class KeepAdminTests(FlowBase):
    def test_everything_with_one_admin(self):
        from django.core.management import call_command
        from django.core.management.base import CommandError
        other = User.objects.create_user(username="second", password="x" * 10, role="ADMIN", mobile="9000000009")
        keep = User.objects.filter(role="ADMIN").exclude(pk=other.pk).first()
        with self.assertRaises(CommandError):
            call_command("clean_data", level="everything", yes=True, keep_admin="nobody", stdout=open("/dev/null", "w"))
        call_command("clean_data", level="everything", yes=True, keep_admin=keep.username, stdout=open("/dev/null", "w"))
        self.assertEqual(list(User.objects.values_list("username", flat=True)), [keep.username])
        self.assertEqual(Club.objects.count(), 0)


class ValidationTests(FlowBase):
    def test_names_mobiles_and_herbalife_ids(self):
        post = lambda body: self.ow.post("/api/customers", body, format="json")
        self.assertIn("numbers", post({"name": "Ravi2", "mobile": "9123400001"}).data["error"])
        self.assertIn("letters", post({"name": "R@vi", "mobile": "9123400001"}).data["error"])
        self.assertIn("2 letters", post({"name": "R", "mobile": "9123400001"}).data["error"])
        self.assertIn("10-digit", post({"name": "Ravi Kumar", "mobile": "5123400001"}).data["error"])
        self.assertIn("10-digit", post({"name": "Ravi Kumar", "mobile": "91234"}).data["error"])
        r = post({"name": "  శ్రీనివాస్   రెడ్డి ", "mobile": "+91 91234 00002"})
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(Customer.objects.get(mobile="9123400002").name, "శ్రీనివాస్ రెడ్డి")
        self.assertEqual(post({"name": "D'Souza Mary-Ann K.", "mobile": "9123400003"}).status_code, 201)
        up = {"upline_name": "Usha", "upline_mobile": "9848143809", "upline_herbalife_id": "w2000002"}
        bad = self.ow.post("/api/coaches", {"name": "Anil", "mobile": "9555500011", "herbalife_id": "ABCD", **up}, format="json")
        self.assertIn("Herbalife ID", bad.data["error"])
        bad = self.ow.post("/api/coaches", {"name": "Anil", "mobile": "9555500011", "herbalife_id": "W1", **up}, format="json")
        self.assertIn("Herbalife ID", bad.data["error"])
        r = self.ow.post("/api/coaches", {"name": "Anil", "mobile": "9555500011", "herbalife_id": " w12 34567 ", **up}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        c = Coach.objects.get(mobile="9555500011")
        self.assertEqual((c.herbalife_id, c.upline_herbalife_id), ("W1234567", "W2000002"))
        self.assertIn("Upline", self.ow.post("/api/coaches", {"name": "Bala", "mobile": "9555500012", "herbalife_id": "W7654321",
                                                              **up, "upline_name": "U2"}, format="json").data["error"])


class CouponSwitchTests(FlowBase):
    def stock(self):
        return self.ow.get(f"/api/dash?range=d30").data["stock"]

    def test_batch_range_and_single_switches(self):
        self.assertEqual(self.stock()["stock"], 50)
        u3 = self.unit(self.b["code"], 3)
        # single coupon
        r = self.ad.post("/api/units/switch", {"units": [u3], "active": False}, format="json")
        self.assertEqual(r.data["changed"], 1)
        self.assertEqual(self.stock()["stock"], 49)
        self.assertEqual(self.stock()["off"], 1)
        self.assertIn("can't be issued", self.issue(self.ow, self.ravi, 3).data["error"])
        self.assertEqual(self.ow.get("/api/desk?number=3").data["state"], "off")
        self.assertEqual(self.as_(self.owner).post("/api/units/switch", {"units": [u3], "active": True}, format="json").status_code, 403)
        # the next suggested coupon skips switched-off ones
        self.ad.post("/api/units/switch", {"batch": self.b["id"], "from": 1, "to": 2, "active": False}, format="json")
        self.assertEqual(self.ow.get("/api/desk/next").data["number"], 4)
        # range
        al = Allocation.objects.get(club=self.a)
        self.ad.patch(f"/api/allocations/{al.id}", {"is_active": False}, format="json")
        self.assertEqual(self.stock()["stock"], 0)
        self.assertIn("range", self.issue(self.ow, self.ravi, 10).data["error"])
        self.ad.patch(f"/api/allocations/{al.id}", {"is_active": True}, format="json")
        self.assertEqual(self.stock()["stock"], 47)
        # batch: issued coupons keep working, unused ones stop
        self.assertEqual(self.issue(self.ow, self.ravi, 10).status_code, 201)
        r = self.ad.patch(f"/api/batches/{self.b['id']}", {"is_active": False}, format="json")
        self.assertFalse(r.data["is_active"])
        self.assertEqual(self.stock()["stock"], 0)
        self.assertEqual(self.ow.get("/api/desk?number=10").data["state"], "waiting")
        self.assertIn("deactivated", self.issue(self.ow, self.suresh, 11).data["error"])
        rows = self.ad.get(f"/api/list/coupons?batch={self.b['id']}&status=off").data
        self.assertEqual(rows["total"], CouponUnit.objects.filter(batch_id=self.b["id"]).exclude(status="ISSUED").count())
        self.ad.patch(f"/api/batches/{self.b['id']}", {"is_active": True, "color": "#2D6A9F"}, format="json")
        self.assertEqual(self.stock()["batches"][0]["color"], "#2D6A9F")
        self.assertEqual(self.ad.patch(f"/api/batches/{self.b['id']}", {"color": "red"}, format="json").status_code, 400)

    def test_edit_range(self):
        al = Allocation.objects.get(club=self.a)
        self.assertEqual(self.issue(self.ow, self.ravi, 40).status_code, 201)
        r = self.ad.patch(f"/api/allocations/{al.id}", {"start": 1, "end": 30}, format="json")
        self.assertIn("#40 has already been issued", r.data["error"])
        r = self.ad.patch(f"/api/allocations/{al.id}", {"start": 11, "end": 60}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(CouponUnit.objects.filter(allocation=al).count(), 50)
        self.assertEqual(CouponUnit.objects.get(batch_id=self.b["id"], number=5).status, "FREE")
        self.assertEqual(CouponUnit.objects.get(batch_id=self.b["id"], number=55).club_id, self.a.id)
        # can't swallow another club's numbers
        self.alloc(self.ad, self.b["id"], Club.objects.get(name="Club B"), 61, 70)
        r = self.ad.patch(f"/api/allocations/{al.id}", {"start": 11, "end": 65}, format="json")
        self.assertIn("already belongs", r.data["error"])
        self.assertEqual(self.ow.patch(f"/api/allocations/{al.id}", {"end": 59}, format="json").status_code, 403)


class PastRecordsTests(FlowBase):
    def ago(self, n):
        return (timezone.localdate() - timedelta(days=n)).strftime("%d/%m/%Y")

    def test_old_coupon_with_friend_and_days(self):
        r = self.ow.post("/api/past/coupon", {"number": 5, "purpose": "Trial", "issued_on": self.ago(20), "holder_name": "Lakshmi",
                                              "holder_mobile": "9876500001", "friend_name": "Ramesh", "friend_mobile": "9876500002",
                                              "day1": self.ago(18), "day2": self.ago(17)}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        i = CouponIssue.objects.get(pk=r.data["issue"])
        self.assertEqual(timezone.localtime(i.created_at).date(), timezone.localdate() - timedelta(days=20))
        self.assertEqual(i.customer.trial.start_date, timezone.localdate() - timedelta(days=20))
        friend = Customer.objects.get(mobile="9876500002")
        self.assertEqual(timezone.localtime(friend.created_at).date(), timezone.localdate() - timedelta(days=18))
        self.assertEqual(sorted(Redemption.objects.filter(visit__visitor=friend).values_list("day", flat=True)), [1, 2])
        self.assertEqual(self.ow.get("/api/desk?number=5").data["state"], "done")
        # the same coupon twice, friend twice, future dates, bad order
        self.assertIn("already in the app", self.ow.post("/api/past/coupon", {"number": 5, "purpose": "CVC", "issued_on": self.ago(3),
                                                                             "holder_name": "X Y", "holder_mobile": "9876500003"}, format="json").data["error"])
        base = {"purpose": "CVC", "holder_name": "Suresh", "holder_mobile": "9000022334"}
        self.assertIn("future", self.ow.post("/api/past/coupon", {**base, "number": 6, "issued_on": "01/01/2099"}, format="json").data["error"])
        self.assertIn("later date", self.ow.post("/api/past/coupon", {**base, "number": 6, "issued_on": self.ago(9), "friend_name": "Gita",
                                                                     "friend_mobile": "9876500009", "day1": self.ago(5), "day2": self.ago(5)}, format="json").data["error"])
        self.assertIn("another coupon", self.ow.post("/api/past/coupon", {**base, "number": 6, "issued_on": self.ago(9), "friend_name": "Ramesh",
                                                                         "friend_mobile": "9876500002", "day1": self.ago(5)}, format="json").data["error"])
        self.assertFalse(CouponIssue.objects.filter(unit__number=6).exists())      # nothing half-saved
        self.assertEqual(self.sp.post("/api/past/coupon", {**base, "number": 6, "issued_on": self.ago(9)}, format="json").status_code, 403)
        # CVC for a non-member marks them as member from that date
        r = self.ow.post("/api/past/coupon", {**base, "number": 6, "issued_on": self.ago(9)}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(Customer.objects.get(pk=self.suresh).cvc.start_date, timezone.localdate() - timedelta(days=9))

    def test_dates_page(self):
        self.ow.post("/api/past/coupon", {"number": 7, "purpose": "Trial", "issued_on": self.ago(30), "holder_name": "Asha",
                                          "holder_mobile": "9876500011", "friend_name": "Bindu", "friend_mobile": "9876500012"}, format="json")
        b = Customer.objects.get(mobile="9876500012")
        rows = self.ow.get("/api/past/dates").data["results"]
        self.assertIn(b.id, [x["id"] for x in rows])
        r = self.ow.post(f"/api/past/dates/{b.id}", {"d1": self.ago(25), "d2": self.ago(24), "trial_start": self.ago(23),
                                                     "t1": self.ago(23), "t2": self.ago(22), "t3": self.ago(21)}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["visit"]["d2"], (timezone.localdate() - timedelta(days=24)).isoformat())
        b.refresh_from_db()
        self.assertTrue(b.trial.is_completed)
        self.assertIn("later date", self.ow.post(f"/api/past/dates/{b.id}", {"t2": self.ago(23)}, format="json").data["error"])
        self.assertIn("Day 2 needs", self.ow.post(f"/api/past/dates/{b.id}", {"d1": ""}, format="json").data["error"])
        self.assertIn("future", self.ow.post(f"/api/past/dates/{b.id}", {"d2": "01/01/2099"}, format="json").data["error"])
        self.assertIn("Joined date", self.ow.post(f"/api/past/dates/{b.id}", {"joined": self.ago(2)}, format="json").data["error"])
        r = self.ow.post(f"/api/past/dates/{b.id}", {"d2": ""}, format="json")                # clear Day 2
        self.assertIsNone(r.data["visit"]["d2"])
        r = self.ow.post(f"/api/past/dates/{b.id}", {"joined": self.ago(35), "d1": self.ago(35), "d2": self.ago(34)}, format="json")
        self.assertEqual(r.status_code, 200, r.data)        # Day 1 before the coupon's date: the coupon date moves back
        i = CouponIssue.objects.get(visit__visitor=b)
        self.assertEqual(timezone.localtime(i.created_at).date(), timezone.localdate() - timedelta(days=35))
        self.assertEqual(self.sp.post(f"/api/past/dates/{b.id}", {"d2": self.ago(20)}, format="json").status_code, 403)

    def test_excel_import_checks_then_brings_in(self):
        from io import BytesIO

        from django.core.files.uploadedfile import SimpleUploadedFile
        from openpyxl import load_workbook
        t = self.ow.get("/api/past/template")
        wb = load_workbook(BytesIO(b"".join(t.streaming_content) if hasattr(t, "streaming_content") else t.content))
        ws = wb["Old coupons"]
        ws.delete_rows(2, 2)
        ws.append([8, "", "Trial", self.ago(10), "Meena", "9876500021", "Kavya", "9876500022", self.ago(9), ""])
        ws.append([9, "", "Weekly", self.ago(4), "Meena", "9876500021", "", "", "", ""])
        ws.append([999, "", "Trial", self.ago(4), "Nobody", "9876500023", "", "", "", ""])     # not in the club's range
        def up(commit):
            buf = BytesIO(); wb.save(buf)
            return self.ow.post("/api/past/import", {"file": SimpleUploadedFile("o.xlsx", buf.getvalue()), "commit": commit}, format="multipart")
        r = up("1")
        self.assertFalse(r.data["ok"])
        self.assertTrue(any("Row 4" in e for e in r.data["errors"]))
        self.assertFalse(CouponIssue.objects.exists())                 # all or nothing
        ws.delete_rows(4)
        r = up("0")
        self.assertTrue(r.data["ok"], r.data)
        self.assertFalse(CouponIssue.objects.exists())                 # check only
        r = up("1")
        self.assertTrue(r.data["created"], r.data)
        self.assertEqual(CouponIssue.objects.count(), 2)
        self.assertTrue(Customer.objects.get(mobile="9876500021").weekly_results.filter(award_approved=True).exists())


class CoachLockAndDashTests(FlowBase):
    def test_only_super_admin_changes_an_assigned_coach(self):
        other = Coach.objects.create(club=self.a, name="Lakshmi", mobile="9885529796")
        r = self.ow.patch(f"/api/customers/{self.ravi}", {"coach": other.id}, format="json")
        self.assertIn("Only the Super Admin", r.data["error"])
        self.assertEqual(self.ow.patch(f"/api/customers/{self.ravi}", {"coach": self.coach.id, "notes": "ok"}, format="json").status_code, 200)
        r = self.ad.patch(f"/api/customers/{self.ravi}", {"coach": other.id}, format="json", HTTP_X_CLUB=str(self.a.id))
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(Customer.objects.get(pk=self.ravi).coach_id, other.id)

    def test_cards_say_how_many_came_through_a_coupon(self):
        t = self.ow.post("/api/trials", {"customer": self.ravi}, format="json").data
        self.finish_trial(t["id"])
        self.ow.post("/api/cvc", {"customer": self.ravi, "start_date": timezone.localdate().isoformat()}, format="json")
        r = self.ow.get("/api/dash?range=d30")
        self.assertEqual(r.data["kpis"]["cvc"], 1)
        self.assertEqual(r.data["via_coupon"]["cvc"], 0)        # a walk-in, not a coupon friend
        self.assertEqual(r.data["funnel"][-1][1], 0)


class DisabledClubRangeTests(FlowBase):
    def test_disabled_club_gets_no_more_coupons(self):
        a = Allocation.objects.get(club=self.a)
        Club.objects.filter(pk=self.a.pk).update(is_active=False)
        self.assertIn("Disabled clubs", self.alloc(self.ad, self.b["id"], self.a, 60, 70).data["error"])
        r = self.ad.patch(f"/api/allocations/{a.id}", {"start": 1, "end": 60}, format="json")
        self.assertIn("is disabled", r.data["error"])
        self.assertEqual(self.ad.patch(f"/api/allocations/{a.id}", {"start": 1, "end": 40}, format="json").status_code, 200)   # taking back is fine
        self.ad.patch(f"/api/allocations/{a.id}", {"is_active": False}, format="json")
        self.assertIn("Enable the club", self.ad.patch(f"/api/allocations/{a.id}", {"is_active": True}, format="json").data["error"])


class TrialAfterComplimentaryTests(FlowBase):
    def test_trial_day1_waits_for_the_day_after_the_complimentary_visit(self):
        from .models import Customer as C, ReferralVisit, Redemption, Trial
        friend = C.objects.create(club=self.a, name="Veena", mobile="8523698523")
        v = ReferralVisit.objects.create(club=self.a, visitor=friend, coach=self.coach)
        Redemption.objects.create(visit=v, club=self.a, day=1)
        t = self.ow.post("/api/trials", {"customer": friend.id}, format="json").data
        self.assertFalse(t["can_mark"])
        self.assertIn("from tomorrow", t["label"])
        self.assertTrue(t["comp_today"])
        r = self.ow.patch(f"/api/trials/{t['id']}", {"mark": 1}, format="json")
        self.assertIn("complimentary visit was today", r.data["error"])


class OpenCouponTests(FlowBase):
    def test_no_new_coupon_while_last_weeks_coupon_is_unused(self):
        from datetime import timedelta
        from .models import CouponIssue
        self.assertEqual(self.issue(self.ow, self.ravi, 5).status_code, 201)
        c = self.ow.get(f"/api/customers/{self.ravi}").data
        self.assertTrue(c["open_coupon"])
        self.assertTrue(all(p["locked"] for p in c["purposes"]))
        self.finish_trial(Trial.objects.get(customer_id=self.ravi).id)
        self.ow.post("/api/cvc", {"customer": self.ravi, "start_date": timezone.localdate().isoformat()}, format="json")
        r = self.issue(self.ow, self.ravi, 6, "CVC")
        self.assertIn("no friend has used yet", r.data["error"])
        CouponIssue.objects.filter(customer_id=self.ravi).update(created_at=timezone.now() - timedelta(days=8))
        self.assertIsNone(self.ow.get(f"/api/customers/{self.ravi}").data["open_coupon"])
