#!/usr/bin/env bash
# بريد «نظام الجمعيات» عبر Resend (SMTP) لفرعَي Neon — رموز التأكيد وروابط استعادة كلمة المرور.
#
#   ١) أنشئ مفتاحاً في Resend: API Keys ← Create ← Permission: Sending access ← Domain: ibrahimsaud.com
#   ٢) احفظه في services/charity/.env.smtp (خارج git) بسطر واحد:  RESEND_SMTP_KEY=re_...
#   ٣) bash services/charity/scripts/smtp.sh [production|staging|all]      (الافتراضيّ all)
#      bash services/charity/scripts/smtp.sh test <بريدك>                    رسالة تجربة من الفرعين
#      bash services/charity/scripts/smtp.sh shared [production|staging]   رجوع لبريد Neon المشترك
#
# المفتاح لا يُطبع ولا يُكتب في أيّ ملفّ آخر. المرسِل على دومين موثّق في Resend (ibrahimsaud.com).
set -euo pipefail
cd "$(dirname "$0")/.."
PROJECT=old-hill-68244483
SENDER_EMAIL="${SMTP_SENDER_EMAIL:-noreply@ibrahimsaud.com}"
SENDER_NAME="${SMTP_SENDER_NAME:-نظام الجمعيات}"
branches() { case "${1:-all}" in all) echo production staging;; production|staging) echo "$1";; *) echo "فرع غير معروف: $1" >&2; exit 2;; esac; }

case "${1:-all}" in
  test)
    to="${2:?اكتب البريد: smtp.sh test you@example.com}"
    for b in production staging; do
      echo "== $b"; neon neon-auth config email-provider test --project-id "$PROJECT" --branch "$b" --recipient-email "$to"
    done ;;
  shared)
    for b in $(branches "${2:-all}"); do
      echo "== $b"; neon neon-auth config email-provider update --project-id "$PROJECT" --branch "$b" --type shared
    done ;;
  *)
    [ -f .env.smtp ] || { echo "الملفّ services/charity/.env.smtp غير موجود — انظر الخطوة ٢ أعلى السكربت" >&2; exit 1; }
    KEY="$(sed -n 's/^RESEND_SMTP_KEY=//p' .env.smtp | tr -d '"\r ' )"
    [[ "$KEY" == re_* ]] || { echo "RESEND_SMTP_KEY لا يبدأ بـ re_ — تأكّد من الملفّ" >&2; exit 1; }
    for b in $(branches "${1:-all}"); do
      echo "== $b"
      neon neon-auth config email-provider update --project-id "$PROJECT" --branch "$b" \
        --type standard --host smtp.resend.com --port 465 --username resend --password "$KEY" \
        --sender-email "$SENDER_EMAIL" --sender-name "$SENDER_NAME" 2>&1 | grep -vi password || true
      neon neon-auth config email-provider get --project-id "$PROJECT" --branch "$b" | grep -vi password
    done ;;
esac
