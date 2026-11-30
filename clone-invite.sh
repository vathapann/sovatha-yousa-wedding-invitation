#!/usr/bin/env bash
# Clone a live invitation as a second, independent invitation that differs only
# by date — e.g. one invitation per wedding day — and later re-sync its content.
#
# The copy gets its own order, access code, dashboard key, guest list, RSVPs,
# wishes and view counter. Photos and music are shared (same URLs); deleting a
# photo from one portal keeps the file while the other still uses it.
# The source's clock time is kept; only the calendar date changes.
#
# Usage:
#   ./clone-invite.sh <source-slug> <new-slug> <YYYY-MM-DD> [--remote|--local]
#   ./clone-invite.sh sovatha-yousa sovatha-yousa-26oct 2026-10-26
#
#   ./clone-invite.sh --sync <source-slug> <copy-slug> [--remote|--local]
#   ./clone-invite.sh --sync sovatha-yousa sovatha-yousa-26oct
#
# --template=<id> (clone only) gives the copy a different design, e.g.
#   ./clone-invite.sh sovatha-yousa-26nov sovatha-yousa-26nov-sakura 2026-11-26 --template=sakura-romance
# Its design settings (background, fonts) start fresh, since the source's were
# chosen for another template.
#
# --sync overwrites the copy's content (text, photos, music, style) with the
# source's latest, keeping the copy's own template, date, order of the day,
# venue + map link, slug, access code, dashboard, guests, RSVPs and wishes.
# A copy on a different template also keeps its own style.
# Other edits made directly in the copy's portal are lost on the next sync —
# edit the source, then sync. (Schedule and venue are the exceptions: edit
# them in each portal.)
#
# The source's own date is never changed — set it in its portal (edit.html).
set -euo pipefail

# --template=<id> may appear anywhere; pull it out before the positional args.
TEMPLATE=""
ARGS=()
for a in "$@"; do
  case "$a" in
    --template=*) TEMPLATE="${a#--template=}" ;;
    *) ARGS+=("$a") ;;
  esac
done
set -- "${ARGS[@]}"
if [[ -n "$TEMPLATE" ]] && ! grep -q "\"id\": \"$TEMPLATE\"" marketplace/templates.json; then
  echo "Unknown template '$TEMPLATE'. Available:"; grep -o '"id": "[^"]*"' marketplace/templates.json; exit 1
fi

MODE=clone
if [[ "${1:-}" == "--sync" ]]; then
  MODE=sync
  shift
fi

SRC="${1:?source slug required}"
NEW="${2:?target slug required}"
if [[ "$MODE" == clone ]]; then
  DATE="${3:?new date (YYYY-MM-DD) required}"
  TARGET="${4:---remote}"
  [[ "$DATE" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || { echo "Date must be YYYY-MM-DD."; exit 1; }
else
  DATE=""
  TARGET="${3:---remote}"
fi

[[ "$NEW" =~ ^[a-z0-9-]+$ ]] || { echo "Target slug must be lowercase letters, digits and dashes."; exit 1; }
[[ "$SRC" =~ ^[a-z0-9-]+$ ]] || { echo "Source slug must be lowercase letters, digits and dashes."; exit 1; }
[[ "$SRC" != "$NEW" ]] || { echo "Source and target must differ."; exit 1; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "Reading '$SRC' and '$NEW' (${TARGET#--})…"
npx wrangler d1 execute DB "$TARGET" --json --command \
  "SELECT i.slug, i.template_id, i.config_json, i.order_id,
          o.email, o.phone, o.access_code, o.intake_json, o.tg_chat_id
   FROM invites i LEFT JOIN orders o ON o.id = i.order_id
   WHERE i.slug IN ('$SRC', '$NEW')" > "$TMP/rows.json"

python3 - "$TMP/rows.json" "$TMP/out.sql" "$MODE" "$SRC" "$NEW" "$DATE" "$TEMPLATE" <<'PY'
import sys, json, io, secrets

rows_path, sql_path, mode, src_slug, new_slug, new_date, new_template = sys.argv[1:8]
try:
    rows = {r['slug']: r for r in json.load(io.open(rows_path, encoding='utf-8'))[0]['results']}
except Exception:
    sys.exit("Could not read from the database.")
row = rows.get(src_slug)
if not row:
    sys.exit(f"No invitation '{src_slug}'. Is the slug right?")
target = rows.get(new_slug)

def q(v):
    """SQLite string literal, or NULL."""
    if v is None:
        return 'NULL'
    return "'" + str(v).replace("'", "''") + "'"

# Same alphabet as the Worker's newAccessCode() (no 0/O, 1/I/L).
ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
def access_code():
    return ''.join(secrets.choice(ALPHABET) for _ in range(8))

cfg = json.loads(row['config_json'])
src_iso = cfg.get('dateISO') or ''

if mode == 'sync':
    if not target:
        sys.exit(f"No invitation '{new_slug}' to sync — clone it first.")
    # Source content, but the copy keeps what belongs to its own event day:
    # the date, the order of the day and the venue (with its map link) — and
    # its own design: the template, plus its style when that template differs.
    tcfg = json.loads(target['config_json'])
    keep = ['dateISO', 'dateDisplay', 'schedule', 'venueName', 'venueAddress', 'mapsUrl']
    if target['template_id'] != row['template_id']:
        keep.append('style')
    for k in keep:
        if k in tcfg:
            cfg[k] = tcfg[k]
        else:
            cfg.pop(k, None)
    sql = f"""
UPDATE invites SET config_json = {q(json.dumps(cfg, ensure_ascii=False))}
WHERE slug = {q(new_slug)};
"""
    io.open(sql_path, 'w', encoding='utf-8').write(sql)
    print()
    print(f"  SYNC  /i/{src_slug}/  →  /i/{new_slug}/")
    print(f"        keeping date {cfg.get('dateISO') or '(none)'}, its own schedule + venue   access code {target['access_code']}")
    sys.exit(0)

if target:
    sys.exit(f"Slug '{new_slug}' is already taken — pick another, or use --sync to update it.")

time_part = src_iso[10:] if len(src_iso) > 10 else 'T17:00'
cfg['dateISO'] = new_date + time_part
y, m, d = new_date.split('-')
cfg['dateDisplay'] = f"{d} · {m} · {y}"
template = new_template or row['template_id']
if template != row['template_id']:
    cfg['style'] = {}  # the source's background/fonts were picked for its own template

order_id = 'ord_' + secrets.token_hex(6)
new_code = access_code()
dash_key = secrets.token_hex(12)

sql = f"""
INSERT INTO orders
  (id, email, phone, template_id, wedding_date, agreed_at, status, access_code, intake_json, tg_chat_id)
VALUES
  ({q(order_id)}, {q(row['email'])}, {q(row['phone'])}, {q(template)},
   {q(new_date)}, datetime('now'), 'published', {q(new_code)}, {q(row['intake_json'])},
   {q(row['tg_chat_id'])});

INSERT INTO invites (slug, order_id, template_id, config_json, dash_key, status)
VALUES ({q(new_slug)}, {q(order_id)}, {q(template)},
        {q(json.dumps(cfg, ensure_ascii=False))}, {q(dash_key)}, 'live');
"""

# An original published without a code gets one, so both can sign in.
src_code = row['access_code']
if not src_code:
    src_code = access_code()
    sql += f"UPDATE orders SET access_code = {q(src_code)} WHERE id = {q(row['order_id'])};\n"

io.open(sql_path, 'w', encoding='utf-8').write(sql)

print()
print(f"  ORIGINAL  /i/{src_slug}/   date {src_iso or '(none)'}   access code {src_code}")
print(f"  NEW COPY  /i/{new_slug}/   date {cfg['dateISO']}   access code {new_code}   template {template}")
print(f"            dashboard /dash/{new_slug}?key={dash_key}")
PY

echo
echo "Writing…"
npx wrangler d1 execute DB "$TARGET" --file "$TMP/out.sql" > /dev/null
echo "Done."
