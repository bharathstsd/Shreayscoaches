from django.urls import path

from . import past
from . import v2
from . import views as v

urlpatterns = [
    path("auth/login", v.login), path("auth/logout", v.logout), path("auth/me", v.me), path("auth/guide", v.guide_pref),
    path("auth/change-password", v.change_password), path("auth/forgot", v.forgot_password),
    path("resets", v.reset_list), path("resets/<int:pk>/generate", v.reset_generate), path("resets/<int:pk>/reject", v.reset_reject),
    path("clubs", v.clubs), path("clubs/<int:pk>", v.club_detail), path("clubs/<int:pk>/toggle", v.club_toggle),
    path("users", v.users), path("users/<int:pk>", v.user_detail),
    path("coaches", v.coaches), path("coaches/<int:pk>", v.coach_detail),
    path("batches", v.batches), path("batches/<int:pk>", v.batch_detail),
    path("allocations", v.allocations), path("stock", v.stock), path("stock/find", v.stock_find),
    path("customers", v.customers), path("customers/<int:pk>", v.customer_detail),
    path("trials", v.trials), path("trials/<int:pk>", v.trial_detail),
    path("cvc", v.cvc), path("weekly", v.weekly), path("weekly/<int:pk>/approve", v.weekly_approve),
    path("issues", v.issues), path("issues/<int:pk>", v.issue_detail), path("issues/<int:pk>/reassign", v.issue_reassign),
    path("visits", v.visits), path("redemptions", v.redemptions), path("redemptions/<int:pk>/void", v.redemption_void),
    path("dashboard", v.dashboard), path("referral-tree", v.referral_tree), path("export.csv", v.export_csv),
    path("past/dates", past.dates_list), path("past/dates/<int:pk>", past.customer_dates), path("past/coupon", past.past_coupon),
    path("past/import", past.past_import), path("past/template", past.past_template),
    path("audit", v.audit_log), path("import", v.import_excel), path("import/template", v.import_template),
    path("users/<int:pk>/reset", v.user_reset), path("allocations/<int:pk>/return", v.allocation_return), path("allocations/<int:pk>", v.allocation_detail), path("units/switch", v.units_switch),
    path("desk", v2.desk), path("desk/next", v2.desk_next), path("search", v2.search), path("dash", v2.dash),
    path("list/customers", v2.customer_list), path("list/referrals", v2.referral_list), path("list/coaches", v2.coach_list), path("list/coupons", v2.coupon_list),
]
